const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Roadmap, TrainerCapacity } = require('../db/models');

/**
 * @swagger
 * /api/roadmap/create:
 *   post:
 *     summary: Create a learning roadmap (Trainer + Student collaboration)
 *     tags: [Roadmap Management]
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
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               weeklyHours:
 *                 type: number
 *               monthlyPrice:
 *                 type: number
 *               phases:
 *                 type: array
 *     responses:
 *       201:
 *         description: Roadmap created
 */
router.post('/create', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { studentId, title, description, weeklyHours, monthlyPrice, phases } = req.body;

        if (!studentId || !title || !weeklyHours || !monthlyPrice || !phases) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        const student = await User.findByPk(studentId);
        if (!student || student.role !== 'student') {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        if (!student.hasReadGuidance) {
            return res.status(400).json({ success: false, message: 'Student must read guidance document first' });
        }

        const capacity = await TrainerCapacity.findOne({ where: { trainerId: req.user.id } });
        if (!capacity) {
            return res.status(400).json({ success: false, message: 'Trainer must declare capacity first' });
        }

        if (capacity.currentStudents >= capacity.maxStudents) {
            return res.status(400).json({ success: false, message: 'Trainer capacity exceeded' });
        }

        const roadmap = await Roadmap.create({
            studentId,
            trainerId: req.user.id,
            title,
            description,
            weeklyHours,
            monthlyPrice,
            phases,
            status: 'pending_approval'
        });

        res.status(201).json({
            success: true,
            message: 'Roadmap created and sent for mentor approval',
            data: { roadmap }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/roadmap/{roadmapId}:
 *   get:
 *     summary: Get roadmap details
 *     tags: [Roadmap Management]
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
 *         description: Roadmap details
 */
router.get('/:roadmapId', authenticate, async (req, res) => {
    try {
        const { roadmapId } = req.params;
        const roadmap = await Roadmap.findByPk(roadmapId, {
            include: [
                { model: User, as: 'student', attributes: ['id', 'firstName', 'lastName'] },
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] },
                { model: User, as: 'mentor', attributes: ['id', 'firstName', 'lastName'] }
            ]
        });

        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        const isAuthorized =
            roadmap.studentId === req.user.id ||
            roadmap.trainerId === req.user.id ||
            roadmap.mentorId === req.user.id ||
            req.user.role === 'umbrella_admin' ||
            req.user.role === 'wing_admin';

        if (!isAuthorized) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        res.json({ success: true, data: { roadmap } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/roadmap/{roadmapId}/update:
 *   put:
 *     summary: Update roadmap (after change request)
 *     tags: [Roadmap Management]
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
 *         description: Roadmap updated
 */
router.put('/:roadmapId/update', authenticate, authorize('trainer'), async (req, res) => {
    try {
        const { roadmapId } = req.params;
        const updates = req.body;

        const roadmap = await Roadmap.findByPk(roadmapId);
        if (!roadmap) {
            return res.status(404).json({ success: false, message: 'Roadmap not found' });
        }

        if (roadmap.trainerId !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        if (roadmap.status !== 'changes_requested') {
            return res.status(400).json({ success: false, message: 'Roadmap is not in changes_requested status' });
        }

        await roadmap.update({ ...updates, status: 'pending_approval' });

        res.json({ success: true, message: 'Roadmap updated and resubmitted for approval' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
