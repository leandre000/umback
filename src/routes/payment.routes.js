const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, Payment, Wallet, WalletTransaction, Company } = require('../db/models');

/**
 * @swagger
 * tags:
 *   name: Payment Management
 *   description: Handling payments and wallets
 */

/**
 * @swagger
 * /api/payment/submit:
 *   post:
 *     summary: Submit monthly payment
 *     tags: [Payment Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               roadmapId:
 *                 type: string
 *               amount:
 *                 type: number
 *               paymentMethod:
 *                 type: string
 *               transactionRef:
 *                 type: string
 *     responses:
 *       201:
 *         description: Payment processed
 */
router.post('/submit', authenticate, authorize('student'), async (req, res) => {
    try {
        const { roadmapId, amount, paymentMethod, transactionRef } = req.body;

        if (!roadmapId || !amount || !paymentMethod) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        if (roadmap.studentId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        // Logic Change: Payment should probably check Company Price?
        // But here roadmap has monthlyPrice.
        // Assuming roadmap price is set based on Company Price.

        const student = await User.findByPk(req.user.id);
        const company = await Company.findByPk(student.companyId);

        if (!company) {
            return res.status(400).json({ success: false, message: 'Student is not enrolled in a company' });
        }

        // Distribution
        const companyId = student.companyId;
        const umbrellaAdminId = null; // System

        // Default percentages (could be env vars)
        const companyPercentage = parseFloat(process.env.COMPANY_WALLET_PERCENTAGE || 35) / 100;
        const umbrellaPercentage = parseFloat(process.env.UMBRELLA_WALLET_PERCENTAGE || 65) / 100;

        const companyAmount = amount * companyPercentage;
        const umbrellaAmount = amount * umbrellaPercentage;

        // Create payment record
        const payment = await Payment.create({
            studentId: req.user.id,
            roadmapId,
            amount,
            paymentMethod,
            transactionRef: transactionRef || `TXN-${Date.now()}`,
            status: 'completed',
            companyAmount,
            umbrellaAmount,
            validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        });

        // Update student payment status
        await User.update({ hasActivePayment: true }, { where: { id: req.user.id } });

        // Distribute to Company Wallet
        const companyWallet = await Wallet.findOne({ where: { companyId, type: 'company' } });
        if (companyWallet) {
            await companyWallet.update({ balance: parseFloat(companyWallet.balance) + companyAmount });
            await WalletTransaction.create({
                walletId: companyWallet.id,
                type: 'payment_received',
                amount: companyAmount,
                paymentId: payment.id,
                studentId: req.user.id,
                status: 'completed'
            });
        }

        // Distribute to Umbrella Wallet
        const umbrellaWallet = await Wallet.findOne({ where: { type: 'umbrella' } });
        if (umbrellaWallet) {
            await umbrellaWallet.update({ balance: parseFloat(umbrellaWallet.balance) + umbrellaAmount });
            await WalletTransaction.create({
                walletId: umbrellaWallet.id,
                type: 'payment_received',
                amount: umbrellaAmount,
                paymentId: payment.id,
                studentId: req.user.id,
                status: 'completed'
            });
        }

        res.status(201).json({
            success: true,
            message: 'Payment processed successfully',
            data: {
                payment,
                distribution: { company: companyAmount, umbrella: umbrellaAmount }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/payment/history:
 *   get:
 *     summary: Get payment history
 *     tags: [Payment Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payment history
 */
router.get('/history', authenticate, authorize('student'), async (req, res) => {
    try {
        const payments = await Payment.findAll({
            where: { studentId: req.user.id },
            order: [['createdAt', 'DESC']]
        });

        res.json({ success: true, data: { payments } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/payment/check-expiry:
 *   post:
 *     summary: Check and update expired payments
 *     tags: [Payment Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Expiry check completed
 */
router.post('/check-expiry', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const now = new Date();

        // Find students with expired payments
        const students = await User.findAll({ where: { role: 'student', hasActivePayment: true } });

        let expiredCount = 0;

        for (const student of students) {
            const activePayments = await Payment.findAll({
                where: {
                    studentId: student.id,
                    validUntil: { [Op.gt]: now }
                }
            });

            if (activePayments.length === 0) {
                await student.update({ hasActivePayment: false });
                expiredCount++;
            }
        }

        res.json({
            success: true,
            message: `${expiredCount} payment(s) expired`,
            data: { expiredCount }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
