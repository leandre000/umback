const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Wing, Roadmap, Session, Payment } = require('../db/models');

/**
 * @swagger
 * /api/student/wings:
 *   get:
 *     summary: Get all available wings
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of wings
 */
router.get('/wings', authenticate, authorize('student'), async (req, res) => {
    try {
        const wings = await Wing.findAll();
        res.json({
            success: true,
            data: { wings }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/wing/select:
 *   post:
 *     summary: Select a wing
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               wingId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Wing selected successfully
 */
router.post('/wing/select', authenticate, authorize('student'), async (req, res) => {
    try {
        const { wingId } = req.body;

        const wing = await Wing.findByPk(wingId);
        if (!wing) {
            return res.status(404).json({ success: false, message: 'Wing not found' });
        }

        await User.update({ wingId }, { where: { id: req.user.id } });

        res.json({
            success: true,
            message: 'Wing selected successfully',
            data: { wing, guidanceDocument: wing.guidanceDocument }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/guidance/confirm:
 *   post:
 *     summary: Confirm reading guidance document
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Guidance confirmed
 */
router.post('/guidance/confirm', authenticate, authorize('student'), async (req, res) => {
    try {
        await User.update({ hasReadGuidance: true }, { where: { id: req.user.id } });
        res.json({ success: true, message: 'Guidance document confirmed' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/roadmap:
 *   get:
 *     summary: Get student's roadmap
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Student roadmap
 */
router.get('/roadmap', authenticate, authorize('student'), async (req, res) => {
    try {
        const roadmaps = await Roadmap.findAll({
            where: { studentId: req.user.id },
            include: [
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName', 'email'] }
            ]
        });
        res.json({ success: true, data: { roadmaps } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/sessions:
 *   get:
 *     summary: Get student's sessions
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of sessions
 */
router.get('/sessions', authenticate, authorize('student'), async (req, res) => {
    try {
        const sessions = await Session.findAll({
            where: { studentId: req.user.id },
            include: [
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }
            ],
            order: [['scheduledAt', 'DESC']]
        });
        res.json({ success: true, data: { sessions } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/session/{sessionId}/confirm:
 *   post:
 *     summary: Confirm session attendance
 *     tags: [Student Portal]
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
router.post('/session/:sessionId/confirm', authenticate, authorize('student'), async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await Session.findByPk(sessionId);

        if (!session) {
            return res.status(404).json({ success: false, message: 'Session not found' });
        }

        if (session.studentId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        await session.update({
            studentConfirmed: true,
            studentConfirmedAt: new Date()
        });

        // Check if both confirmed
        if (session.trainerConfirmed) {
            await session.update({ status: 'confirmed' });
        }

        res.json({ success: true, message: 'Session confirmed successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/student/dashboard:
 *   get:
 *     summary: Get student dashboard data
 *     tags: [Student Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 */
router.get('/dashboard', authenticate, authorize('student'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id, { attributes: { exclude: ['password'] } });
        const roadmaps = await Roadmap.findAll({ where: { studentId: req.user.id } });

        const now = new Date();
        const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const sessions = await Session.findAll({
            where: { studentId: req.user.id },
            order: [['scheduledAt', 'DESC']]
        });

        const weekSessions = sessions.filter(s =>
            s.status === 'confirmed' && new Date(s.scheduledAt) >= weekStart
        );
        const weeklyHours = weekSessions.reduce((total, s) => total + (s.duration / 60), 0);

        const upcomingSessions = sessions.filter(s => new Date(s.scheduledAt) > now).slice(0, 5);
        const payments = await Payment.findAll({
            where: { studentId: req.user.id },
            order: [['createdAt', 'DESC']],
            limit: 3
        });

        res.json({
            success: true,
            data: {
                user,
                roadmaps,
                upcomingSessions,
                weeklyHours,
                requiredWeeklyHours: parseFloat(process.env.MIN_WEEKLY_HOURS || 4.5),
                recentPayments: payments
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
