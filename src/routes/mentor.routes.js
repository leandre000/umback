const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, Checkup } = require('../db/models');

/**
 * @swagger
 * /api/mentor/roadmaps/pending:
 *   get:
 *     summary: Get roadmaps pending approval
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of pending roadmaps
 */
router.get('/roadmaps/pending', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const pendingRoadmaps = await Roadmap.findAll({
            where: { status: 'pending_approval' },
            include: [
                { model: User, as: 'student', attributes: ['id', 'firstName', 'lastName', 'email'] },
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName', 'email'] }
            ]
        });
        res.json({ success: true, data: { roadmaps: pendingRoadmaps } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/roadmap/{roadmapId}/approve:
 *   post:
 *     summary: Approve a roadmap
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roadmapId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Roadmap approved
 */
router.post('/roadmap/:roadmapId/approve', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { roadmapId } = req.params;
        const { comments } = req.body;

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        await roadmap.update({
            status: 'approved',
            mentorId: req.user.id,
            approvedAt: new Date(),
            mentorComments: comments || ''
        });

        await User.update({ hasApprovedRoadmap: true }, { where: { id: roadmap.studentId } });

        res.json({ success: true, message: 'Roadmap approved successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/roadmap/{roadmapId}/reject:
 *   post:
 *     summary: Reject a roadmap
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roadmapId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Roadmap rejected
 */
router.post('/roadmap/:roadmapId/reject', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { roadmapId } = req.params;
        const { reason } = req.body;

        if (!reason) {
            return res.status(400).json({ success: false, message: 'Rejection reason is required' });
        }

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        await roadmap.update({
            status: 'rejected',
            mentorId: req.user.id,
            rejectedAt: new Date(),
            rejectionReason: reason
        });

        res.json({ success: true, message: 'Roadmap rejected' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/roadmap/{roadmapId}/request-changes:
 *   post:
 *     summary: Request changes to a roadmap
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roadmapId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Changes requested
 */
router.post('/roadmap/:roadmapId/request-changes', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { roadmapId } = req.params;
        const { changes } = req.body;

        if (!changes) {
            return res.status(400).json({ success: false, message: 'Change requests are required' });
        }

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        await roadmap.update({
            status: 'changes_requested',
            mentorId: req.user.id,
            requestedChanges: changes,
            changesRequestedAt: new Date()
        });

        res.json({ success: true, message: 'Changes requested successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/checkup/schedule:
 *   post:
 *     summary: Schedule a mentor checkup
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Checkup scheduled
 */
router.post('/checkup/schedule', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { studentId, scheduledAt } = req.body;

        if (!studentId || !scheduledAt) {
            return res.status(400).json({ success: false, message: 'Student ID and scheduled time are required' });
        }

        const checkup = await Checkup.create({
            studentId,
            mentorId: req.user.id,
            scheduledAt,
            status: 'scheduled'
        });

        res.status(201).json({ success: true, message: 'Checkup scheduled successfully', data: { checkup } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/checkup/{checkupId}/complete:
 *   post:
 *     summary: Complete a checkup and approve progression
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: checkupId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Checkup completed
 */
router.post('/checkup/:checkupId/complete', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { checkupId } = req.params;
        const { notes, approveProgression, nextPhase } = req.body;

        const checkup = await Checkup.findByPk(checkupId);
        if (!checkup) {
            return res.status(404).json({ success: false, message: 'Checkup not found' });
        }

        await checkup.update({
            status: 'completed',
            completedAt: new Date(),
            notes,
            approveProgression,
            nextPhase: approveProgression ? nextPhase : null
        });

        res.json({ success: true, message: 'Checkup completed successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/students:
 *   get:
 *     summary: Get mentor's students
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of students
 */
router.get('/students', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const roadmaps = await Roadmap.findAll({
            where: { mentorId: req.user.id, status: 'approved' },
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

        res.json({ success: true, data: { students: uniqueStudents } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/dashboard:
 *   get:
 *     summary: Get mentor dashboard
 *     tags: [Mentor Portal]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data
 */
router.get('/dashboard', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const pendingRoadmaps = await Roadmap.findAll({ where: { status: 'pending_approval' } });
        const approvedRoadmaps = await Roadmap.findAll({ where: { mentorId: req.user.id, status: 'approved' } });
        const checkups = await Checkup.findAll({
            where: { mentorId: req.user.id },
            include: [{ model: User, as: 'student', attributes: ['firstName', 'lastName'] }],
            order: [['scheduledAt', 'DESC']]
        });

        const upcomingCheckups = checkups.filter(c =>
            c.status === 'scheduled' && new Date(c.scheduledAt) > new Date()
        );

        const uniqueStudentIds = [...new Set(approvedRoadmaps.map(r => r.studentId))];

        res.json({
            success: true,
            data: {
                pendingRoadmapsCount: pendingRoadmaps.length,
                activeStudentsCount: uniqueStudentIds.length,
                upcomingCheckups: upcomingCheckups.slice(0, 5),
                recentCheckups: checkups.filter(c => c.status === 'completed').slice(0, 5)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
