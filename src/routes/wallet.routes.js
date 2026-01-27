const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { Roadmap, Session, Wallet, WalletTransaction } = require('../db/models');

/**
 * @swagger
 * /api/wallet/trainer:
 *   get:
 *     summary: Get trainer wallet details
 *     tags: [Wallet Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Trainer wallet
 */
router.get('/trainer', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const wallet = await Wallet.findOne({
            where: { userId: req.user.id, type: 'trainer' },
            include: [{ model: WalletTransaction, as: 'transactions', order: [['createdAt', 'DESC']], limit: 20 }]
        });

        if (!wallet) {
            return res.status(404).json({ success: false, message: 'Wallet not found' });
        }

        res.json({ success: true, data: { wallet } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wallet/trainer/withdraw:
 *   post:
 *     summary: Withdraw from trainer wallet
 *     tags: [Wallet Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount:
 *                 type: number
 *               method:
 *                 type: string
 *               accountDetails:
 *                 type: string
 *     responses:
 *       200:
 *         description: Withdrawal successful
 */
router.post('/trainer/withdraw', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { amount, method, accountDetails } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid amount' });
        }

        const wallet = await Wallet.findOne({ where: { userId: req.user.id, type: 'trainer' } });

        if (!wallet) {
            return res.status(404).json({ success: false, message: 'Wallet not found' });
        }

        if (parseFloat(wallet.balance) < amount) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }

        // Check for disputed sessions
        const disputedSessions = await Session.count({
            where: { trainerId: req.user.id, status: 'flagged', earningsProcessed: false }
        });

        if (disputedSessions > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot withdraw while sessions are disputed',
                data: { disputedSessions }
            });
        }

        // Process withdrawal
        await WalletTransaction.create({
            walletId: wallet.id,
            type: 'withdrawal',
            amount: -amount,
            method,
            accountDetails,
            status: 'completed'
        });

        const newBalance = parseFloat(wallet.balance) - amount;
        await wallet.update({ balance: newBalance });

        res.json({
            success: true,
            message: 'Withdrawal successful',
            data: { newBalance }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wallet/process-earnings:
 *   post:
 *     summary: Process trainer earnings from confirmed sessions
 *     tags: [Wallet Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Earnings processed
 */
router.post('/process-earnings', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const confirmedSessions = await Session.findAll({
            where: { status: 'confirmed', earningsProcessed: false }
        });

        let processedCount = 0;

        for (const session of confirmedSessions) {
            const roadmap = await Roadmap.findByPk(session.roadmapId);
            if (!roadmap) continue;

            // Calculate hourly rate and earnings
            const hourlyRate = parseFloat(roadmap.monthlyPrice) / (roadmap.weeklyHours * 4);
            const sessionHours = session.duration / 60;
            const earnings = hourlyRate * sessionHours;

            const trainerWallet = await Wallet.findOne({
                where: { userId: session.trainerId, type: 'trainer' }
            });

            if (trainerWallet) {
                await trainerWallet.update({
                    balance: parseFloat(trainerWallet.balance) + earnings
                });

                await WalletTransaction.create({
                    walletId: trainerWallet.id,
                    type: 'session_earnings',
                    amount: earnings,
                    sessionId: session.id,
                    status: 'completed'
                });

                await session.update({ earningsProcessed: true });
                processedCount++;
            }
        }

        res.json({
            success: true,
            message: `Processed ${processedCount} session(s)`,
            data: { processedCount }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
