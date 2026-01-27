const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, Session } = require('../db/models');

/**
 * @swagger
 * /api/session/schedule:
 *   post:
 *     summary: Schedule a learning session
 *     tags: [Session Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               studentId:
 *                 type: string
 *               roadmapId:
 *                 type: string
 *               scheduledAt:
 *                 type: string
 *                 format: date-time
 *               duration:
 *                 type: number
 *               meetLink:
 *                 type: string
 *     responses:
 *       201:
 *         description: Session scheduled
 */
router.post('/schedule', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { studentId, roadmapId, scheduledAt, duration, meetLink } = req.body;

        if (!studentId || !roadmapId || !scheduledAt || !duration) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap || roadmap.status !== 'approved') {
            return res.status(400).json({ success: false, message: 'Roadmap not found or not approved' });
        }

        if (roadmap.trainerId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const student = await User.findByPk(studentId);
        if (!student.hasActivePayment) {
            return res.status(400).json({ success: false, message: 'Student does not have active payment' });
        }

        const session = await Session.create({
            studentId,
            trainerId: req.user.id,
            roadmapId,
            scheduledAt,
            duration,
            meetLink: meetLink || `https://meet.google.com/${uuidv4().substring(0, 10)}`,
            status: 'scheduled'
        });

        res.status(201).json({
            success: true,
            message: 'Session scheduled successfully',
            data: { session }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/session/{sessionId}:
 *   get:
 *     summary: Get session details
 *     tags: [Session Management]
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
 *         description: Session details
 */
router.get('/:sessionId', authenticate, async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await Session.findByPk(sessionId, {
            include: [
                { model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] },
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }
            ]
        });

        if (!session) {
            return res.status(404).json({ success: false, message: 'Session not found' });
        }

        const isAuthorized =
            session.studentId === req.user.id ||
            session.trainerId === req.user.id ||
            ['mentor', 'wing_admin', 'umbrella_admin'].includes(req.user.role);

        if (!isAuthorized) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        res.json({ success: true, data: { session } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/session/check-flagged:
 *   post:
 *     summary: Check and flag sessions with incomplete confirmations
 *     tags: [Session Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Flagged sessions
 */
router.post('/check-flagged', authenticate, authorize('umbrella_admin'), async (req, res) => {
    try {
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

        const sessionsToFlag = await Session.findAll({
            where: {
                status: 'scheduled',
                scheduledAt: { [Op.lt]: oneDayAgo },
                [Op.or]: [
                    { trainerConfirmed: false },
                    { studentConfirmed: false }
                ]
            }
        });

        for (const session of sessionsToFlag) {
            await session.update({
                status: 'flagged',
                flaggedAt: new Date(),
                flagReason: `Missing confirmation - Trainer: ${session.trainerConfirmed ? 'Yes' : 'No'}, Student: ${session.studentConfirmed ? 'Yes' : 'No'}`
            });
        }

        res.json({
            success: true,
            message: `${sessionsToFlag.length} sessions flagged`,
            data: { flaggedCount: sessionsToFlag.length }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
