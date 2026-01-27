const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, Session, Payment, Wallet, WalletTransaction, TrainerCapacity } = require('../db/models');

/**
 * @swagger
 * /api/wing-admin/dashboard:
 *   get:
 *     summary: Get wing admin dashboard
 *     tags: [Wing Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 */
router.get('/dashboard', authenticate, authorize('wing_admin'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const wingId = user.wingId;

        if (!wingId) {
            return res.status(400).json({ success: false, message: 'Wing not assigned to admin' });
        }

        const wingWallet = await Wallet.findOne({ where: { wingId, type: 'wing' } });
        const students = await User.findAll({ where: { role: 'student', wingId } });

        const roadmaps = await Roadmap.findAll({
            include: [{ model: User, as: 'student', where: { wingId } }]
        });

        const trainerIds = [...new Set(roadmaps.map(r => r.trainerId))];
        const trainers = await User.findAll({
            where: { id: trainerIds },
            include: [{ model: TrainerCapacity, as: 'capacity', required: false }]
        });

        res.json({
            success: true,
            data: {
                wallet: wingWallet,
                studentsCount: students.length,
                trainersCount: trainers.length,
                activeStudents: students.filter(s => s.hasActivePayment).length,
                trainers: trainers.map(t => ({
                    id: t.id,
                    name: `${t.firstName} ${t.lastName}`,
                    capacity: t.capacity
                }))
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wing-admin/trainers:
 *   get:
 *     summary: Get all trainers in wing
 *     tags: [Wing Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of trainers
 */
router.get('/trainers', authenticate, authorize('wing_admin'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const wingId = user.wingId;

        const roadmaps = await Roadmap.findAll({
            include: [{ model: User, as: 'student', where: { wingId } }]
        });

        const trainerIds = [...new Set(roadmaps.map(r => r.trainerId))];
        const trainers = await Promise.all(trainerIds.map(async id => {
            const trainer = await User.findByPk(id, { attributes: ['id', 'firstName', 'lastName', 'email'] });
            const capacity = await TrainerCapacity.findOne({ where: { trainerId: id } });
            const trainerRoadmaps = await Roadmap.findAll({ where: { trainerId: id, status: 'approved' } });
            const sessions = await Session.findAll({ where: { trainerId: id } });

            return {
                ...trainer.toJSON(),
                capacity,
                activeStudents: trainerRoadmaps.length,
                totalSessions: sessions.length,
                confirmedSessions: sessions.filter(s => s.status === 'confirmed').length
            };
        }));

        res.json({ success: true, data: { trainers } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wing-admin/students:
 *   get:
 *     summary: Get all students in wing
 *     tags: [Wing Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of students
 */
router.get('/students', authenticate, authorize('wing_admin'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const wingId = user.wingId;

        const students = await User.findAll({
            where: { role: 'student', wingId },
            attributes: { exclude: ['password'] }
        });

        const enrichedStudents = await Promise.all(students.map(async student => {
            const roadmaps = await Roadmap.findAll({ where: { studentId: student.id } });
            const sessions = await Session.findAll({ where: { studentId: student.id } });
            const payments = await Payment.findAll({
                where: { studentId: student.id },
                order: [['createdAt', 'DESC']],
                limit: 1
            });

            return {
                ...student.toJSON(),
                roadmapsCount: roadmaps.length,
                sessionsCount: sessions.length,
                lastPayment: payments[0] || null
            };
        }));

        res.json({ success: true, data: { students: enrichedStudents } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wing-admin/wallet:
 *   get:
 *     summary: Get wing wallet
 *     tags: [Wing Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wing wallet information
 */
router.get('/wallet', authenticate, authorize('wing_admin'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const wingId = user.wingId;

        const wallet = await Wallet.findOne({
            where: { wingId, type: 'wing' },
            include: [{ model: WalletTransaction, as: 'transactions', order: [['createdAt', 'DESC']], limit: 20 }]
        });

        if (!wallet) {
            return res.status(404).json({ success: false, message: 'Wing wallet not found' });
        }

        res.json({ success: true, data: { wallet } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/wing-admin/wallet/withdraw:
 *   post:
 *     summary: Withdraw from wing wallet
 *     tags: [Wing Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Withdrawal successful
 */
router.post('/wallet/withdraw', authenticate, authorize('wing_admin'), async (req, res) => {
    try {
        const { amount, method, accountDetails } = req.body;
        const user = await User.findByPk(req.user.id);
        const wingId = user.wingId;

        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: 'Invalid withdrawal amount' });
        }

        const wallet = await Wallet.findOne({ where: { wingId, type: 'wing' } });

        if (!wallet) {
            return res.status(404).json({ success: false, message: 'Wallet not found' });
        }

        if (parseFloat(wallet.balance) < amount) {
            return res.status(400).json({ success: false, message: 'Insufficient balance' });
        }

        // Check if wing has active learning
        const students = await User.findAll({ where: { role: 'student', wingId } });
        const hasActiveStudents = students.some(s => s.hasActivePayment);

        if (!hasActiveStudents) {
            return res.status(403).json({ success: false, message: 'Withdrawal not allowed: No active learning sessions' });
        }

        // Process withdrawal
        await WalletTransaction.create({
            walletId: wallet.id,
            type: 'withdrawal',
            amount: -amount,
            method,
            accountDetails,
            processedBy: req.user.id,
            status: 'completed'
        });

        await wallet.update({ balance: parseFloat(wallet.balance) - amount });

        res.json({
            success: true,
            message: 'Withdrawal processed successfully',
            data: { newBalance: parseFloat(wallet.balance) - amount }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
