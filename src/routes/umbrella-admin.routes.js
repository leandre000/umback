const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Wing, Roadmap, Session, Payment, Wallet } = require('../db/models');

/**
 * @swagger
 * /api/umbrella-admin/dashboard:
 *   get:
 *     summary: Get umbrella admin dashboard (system-wide stats)
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System-wide statistics
 */
router.get('/dashboard', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const [students, trainers, mentors, roadmaps, sessions, payments, wings, umbrellaWallet] = await Promise.all([
            User.count({ where: { role: 'student' } }),
            User.count({ where: { role: 'trainer' } }),
            User.count({ where: { role: 'mentor' } }),
            Roadmap.findAll(),
            Session.findAll(),
            Payment.findAll(),
            Wing.findAll({ include: [{ model: Wallet, as: 'wallet', where: { type: 'wing' }, required: false }] }),
            Wallet.findOne({ where: { type: 'umbrella' } })
        ]);

        const activeStudents = await User.count({ where: { role: 'student', hasActivePayment: true } });
        const totalRevenue = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

        res.json({
            success: true,
            data: {
                stats: {
                    totalStudents: students,
                    activeStudents,
                    totalTrainers: trainers,
                    totalMentors: mentors,
                    totalRoadmaps: roadmaps.length,
                    approvedRoadmaps: roadmaps.filter(r => r.status === 'approved').length,
                    pendingRoadmaps: roadmaps.filter(r => r.status === 'pending_approval').length,
                    totalSessions: sessions.length,
                    confirmedSessions: sessions.filter(s => s.status === 'confirmed').length,
                    flaggedSessions: sessions.filter(s => s.status === 'flagged').length,
                    totalPayments: payments.length,
                    totalRevenue,
                    umbrellaWalletBalance: umbrellaWallet ? parseFloat(umbrellaWallet.balance) : 0
                },
                wings: wings.map(w => ({
                    ...w.toJSON(),
                    walletBalance: w.wallet ? parseFloat(w.wallet.balance) : 0
                }))
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/users:
 *   get:
 *     summary: Get all users with filtering
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of users
 */
router.get('/users', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const { role } = req.query;
        const where = role ? { role } : {};

        const users = await User.findAll({
            where,
            attributes: { exclude: ['password'] }
        });

        res.json({ success: true, data: { users } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/user/{userId}/toggle-active:
 *   post:
 *     summary: Activate or deactivate a user
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User status updated
 */
router.post('/user/:userId/toggle-active', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await User.findByPk(userId);

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        await user.update({ isActive: !user.isActive });

        res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/sessions/flagged:
 *   get:
 *     summary: Get all flagged sessions
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of flagged sessions
 */
router.get('/sessions/flagged', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const sessions = await Session.findAll({
            where: { status: 'flagged' },
            include: [
                { model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] },
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }
            ]
        });

        res.json({ success: true, data: { sessions } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/session/{sessionId}/resolve:
 *   post:
 *     summary: Resolve a flagged session
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Session resolved
 */
router.post('/session/:sessionId/resolve', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { resolution, notes } = req.body;

        const session = await Session.findByPk(sessionId);
        if (!session) {
            return res.status(404).json({ success: false, message: 'Session not found' });
        }

        await session.update({
            status: resolution === 'confirmed' ? 'confirmed' : 'rejected',
            resolvedBy: req.user.id,
            resolutionNotes: notes,
            resolvedAt: new Date()
        });

        res.json({ success: true, message: 'Session resolved successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/payments:
 *   get:
 *     summary: Get all payments
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of payments
 */
router.get('/payments', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const payments = await Payment.findAll({
            include: [{ model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] }],
            order: [['createdAt', 'DESC']]
        });

        res.json({ success: true, data: { payments } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/umbrella-admin/wallets:
 *   get:
 *     summary: Get all wallets
 *     tags: [Umbrella Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all wallets
 */
router.get('/wallets', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const wallets = await Wallet.findAll({
            include: [
                { model: User, as: 'user', attributes: ['firstName', 'lastName'], required: false },
                { model: Wing, as: 'wing', attributes: ['name'], required: false }
            ]
        });

        res.json({ success: true, data: { wallets } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
