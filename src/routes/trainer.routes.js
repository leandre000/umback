const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, Session, Wallet, TrainerCapacity } = require('../db/models');

/**
 * @swagger
 * /api/trainer/capacity:
 *   post:
 *     summary: Declare weekly available hours
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               weeklyHours:
 *                 type: number
 *     responses:
 *       200:
 *         description: Capacity updated
 */
router.post('/capacity', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { weeklyHours } = req.body;

        if (!weeklyHours || weeklyHours < 0) {
            return res.status(400).json({ success: false, message: 'Valid weekly hours required' });
        }

        const minHoursPerStudent = parseFloat(process.env.MIN_WEEKLY_HOURS || 4.5);
        const maxStudents = Math.floor(weeklyHours / minHoursPerStudent);

        const [capacity, created] = await TrainerCapacity.findOrCreate({
            where: { trainerId: req.user.id },
            defaults: { weeklyHours, maxStudents, currentStudents: 0 }
        });

        if (!created) {
            await capacity.update({ weeklyHours, maxStudents });
        }

        res.json({
            success: true,
            message: 'Capacity updated successfully',
            data: { weeklyHours, maxStudents, minHoursPerStudent }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/trainer/capacity:
 *   get:
 *     summary: Get trainer capacity
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Trainer capacity
 */
router.get('/capacity', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const capacity = await TrainerCapacity.findOne({ where: { trainerId: req.user.id } });
        res.json({ success: true, data: { capacity } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/trainer/students:
 *   get:
 *     summary: Get assigned students
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of students
 */
router.get('/students', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const roadmaps = await Roadmap.findAll({
            where: { trainerId: req.user.id },
            include: [{ model: User, as: 'student', attributes: ['id', 'firstName', 'lastName', 'email'] }]
        });

        const uniqueStudents = [];
        const seenIds = new Set();
        roadmaps.forEach(r => {
            if (r.student && !seenIds.has(r.student.id)) {
                seenIds.add(r.student.id);
                uniqueStudents.push(r.student);
            }
        });

        res.json({ success: true, data: { students: uniqueStudents, count: uniqueStudents.length } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/trainer/sessions:
 *   get:
 *     summary: Get trainer's sessions
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of sessions
 */
router.get('/sessions', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const sessions = await Session.findAll({
            where: { trainerId: req.user.id },
            include: [{ model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] }],
            order: [['scheduledAt', 'DESC']]
        });
        res.json({ success: true, data: { sessions } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/trainer/session/{sessionId}/confirm:
 *   post:
 *     summary: Confirm session as trainer
 *     tags: [Trainer Portal]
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
 *         description: Session confirmed
 */
router.post('/session/:sessionId/confirm', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await Session.findByPk(sessionId);

        if (!session) {
            return res.status(404).json({ success: false, message: 'Session not found' });
        }
        if (session.trainerId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        await session.update({
            trainerConfirmed: true,
            trainerConfirmedAt: new Date()
        });

        if (session.studentConfirmed) {
            await session.update({ status: 'confirmed', earningsProcessed: false });
        }

        res.json({ success: true, message: 'Session confirmed successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/trainer/wallet:
 *   get:
 *     summary: Get trainer wallet
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wallet information
 */
router.get('/wallet', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const wallet = await Wallet.findOne({
            where: { userId: req.user.id, type: 'trainer' }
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
 * /api/trainer/dashboard:
 *   get:
 *     summary: Get trainer dashboard
 *     tags: [Trainer Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 */
router.get('/dashboard', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const capacity = await TrainerCapacity.findOne({ where: { trainerId: req.user.id } });
        const roadmaps = await Roadmap.findAll({ where: { trainerId: req.user.id, status: 'approved' } });
        const sessions = await Session.findAll({ where: { trainerId: req.user.id } });
        const wallet = await Wallet.findOne({ where: { userId: req.user.id, type: 'trainer' } });

        const now = new Date();
        const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const upcomingSessions = sessions.filter(s => new Date(s.scheduledAt) > now).slice(0, 5);
        const weekSessions = sessions.filter(s =>
            s.status === 'confirmed' && new Date(s.scheduledAt) >= weekStart
        );
        const weeklyHoursUsed = weekSessions.reduce((total, s) => total + (s.duration / 60), 0);

        const uniqueStudentIds = [...new Set(roadmaps.map(r => r.studentId))];

        res.json({
            success: true,
            data: {
                capacity,
                activeStudents: uniqueStudentIds.length,
                upcomingSessions,
                weeklyHoursUsed,
                weeklyHoursAvailable: capacity ? capacity.weeklyHours : 0,
                walletBalance: wallet ? parseFloat(wallet.balance) : 0,
                pendingEarnings: sessions.filter(s => s.status === 'confirmed' && !s.earningsProcessed).length
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
