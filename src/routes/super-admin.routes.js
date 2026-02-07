const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Company, Roadmap, Session, Payment, Wallet, Field } = require('../db/models');

/**
 * @swagger
 * tags:
 *   name: Super Admin Portal
 *   description: Global system management
 */

/**
 * @swagger
 * /api/super-admin/dashboard:
 *   get:
 *     summary: Get super admin dashboard (system-wide stats)
 *     tags: [Super Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System-wide statistics
 */
router.get('/dashboard', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const [students, trainers, mentors, companies, fields, umbrellaWallet] = await Promise.all([
            User.count({ where: { role: 'student' } }),
            User.count({ where: { role: 'trainer' } }),
            User.count({ where: { role: 'mentor' } }),
            Company.count(),
            Field.count(),
            Wallet.findOne({ where: { type: 'umbrella' } })
        ]);

        const activeStudents = await User.count({ where: { role: 'student', hasActivePayment: true } });

        // Sum total revenue from completed payments
        const totalRevenue = await Payment.sum('amount', { where: { status: 'completed' } }) || 0;

        res.json({
            success: true,
            data: {
                stats: {
                    totalStudents: students,
                    activeStudents,
                    totalTrainers: trainers,
                    totalMentors: mentors,
                    totalCompanies: companies,
                    totalFields: fields,
                    totalRevenue: parseFloat(totalRevenue),
                    umbrellaWalletBalance: umbrellaWallet ? parseFloat(umbrellaWallet.balance) : 0
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/super-admin/users:
 *   get:
 *     summary: Get all users with filtering
 *     tags: [Super Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of users
 */
router.get('/users', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { role } = req.query;
        const where = role ? { role } : {};

        const users = await User.findAll({
            where,
            attributes: { exclude: ['password'] },
            include: [{ model: Company, as: 'company', attributes: ['name'] }]
        });

        res.json({ success: true, data: { users } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/super-admin/user/{userId}/toggle-active:
 *   post:
 *     summary: Activate or deactivate a user
 *     tags: [Super Admin Portal]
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
router.post('/user/:userId/toggle-active', authenticate, authorize('super_admin'), async (req, res) => {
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
 * /api/super-admin/payments:
 *   get:
 *     summary: Get all payments
 *     tags: [Super Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of payments
 */
router.get('/payments', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const payments = await Payment.findAll({
            include: [
                { model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] },
                // Include Roadmap or Company info via User?
                // Payment model has roadmapId
            ],
            order: [['createdAt', 'DESC']]
        });

        res.json({ success: true, data: { payments } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/super-admin/wallets:
 *   get:
 *     summary: Get all wallets
 *     tags: [Super Admin Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all wallets
 */
router.get('/wallets', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const wallets = await Wallet.findAll({
            include: [
                { model: User, as: 'user', attributes: ['firstName', 'lastName'], required: false },
                { model: Company, as: 'company', attributes: ['name'], required: false }
            ]
        });

        res.json({ success: true, data: { wallets } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
