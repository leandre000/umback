const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { User, Company, Roadmap, Session, Checkup, TrainerCapacity, Wallet, WalletTransaction } = require('../db/models');

/**
 * @swagger
 * tags:
 *   name: Mentor Portal
 *   description: Operational control and academic direction for a Company
 */

/**
 * @swagger
 * /api/mentor/dashboard:
 *   get:
 *     summary: Get mentor dashboard (Company Overview)
 *     tags: [Mentor Portal]
 *     responses:
 *       200:
 *         description: Dashboard statistics
 */
router.get('/dashboard', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const companyId = user.companyId;

        if (!companyId) {
            return res.status(400).json({ success: false, message: 'Mentor not assigned to a company' });
        }

        const [wallet, students, roadmaps, sessions] = await Promise.all([
            // Wallet assumed to be per Company but managed by Admin/Mentor via specific role? 
            // The schemas has Wallet linked to Company (formerly Wing).
            Wallet.findOne({ where: { companyId, type: 'company' } }),
            User.findAll({ where: { role: 'student', companyId } }),
            Roadmap.findAll({
                include: [{ model: User, as: 'student', where: { companyId } }]
            }),
            // Sessions could be many, maybe limit or just count?
            // Let's count sessions.
            Session.count({
                include: [{ model: User, as: 'student', where: { companyId } }]
            })
        ]);

        // Detailed session stats might be heavy. Just counts for dashboard.

        const pendingRoadmaps = roadmaps.filter(r => r.status === 'pending_approval');
        const approvedRoadmaps = roadmaps.filter(r => r.status === 'approved');

        const upcomingCheckups = await Checkup.findAll({
            where: { mentorId: req.user.id, status: 'scheduled' },
            include: [{ model: User, as: 'student', attributes: ['firstName', 'lastName'] }],
            order: [['scheduledAt', 'ASC']],
            limit: 5
        });

        res.json({
            success: true,
            data: {
                companyId,
                walletBalance: wallet ? parseFloat(wallet.balance) : 0,
                studentsCount: students.length,
                pendingRoadmapsCount: pendingRoadmaps.length,
                approvedRoadmapsCount: approvedRoadmaps.length,
                totalSessions: sessions, // Count
                upcomingCheckups
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/my-company:
 *   get:
 *     summary: Get details of the mentor's company
 *     tags: [Mentor Portal]
 *     responses:
 *       200:
 *         description: Company details
 */
router.get('/my-company', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        if (!user.companyId) {
            return res.status(404).json({ success: false, message: 'No company assigned' });
        }

        const company = await Company.findByPk(user.companyId);
        res.json({ success: true, data: { company } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/trainers:
 *   get:
 *     summary: Get all trainers in the company
 *     tags: [Mentor Portal]
 *     responses:
 *       200:
 *         description: List of trainers with capacity
 */
router.get('/trainers', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const companyId = user.companyId;

        // Trainers belong to the company
        const trainers = await User.findAll({
            where: { role: 'trainer', companyId },
            attributes: { exclude: ['password'] }
        });

        const enrichedTrainers = await Promise.all(trainers.map(async t => {
            const capacity = await TrainerCapacity.findOne({ where: { trainerId: t.id } });
            // Count active students assigned to this trainer
            const activeStudentsCount = await Roadmap.count({
                where: { trainerId: t.id, status: 'approved' }
            });

            return {
                ...t.toJSON(),
                capacity,
                activeStudentsCount
            };
        }));

        res.json({ success: true, data: { trainers: enrichedTrainers } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/students:
 *   get:
 *     summary: Get all students in the company (enrolled)
 *     tags: [Mentor Portal]
 *     responses:
 *       200:
 *         description: List of students
 */
router.get('/students', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        const companyId = user.companyId;

        const students = await User.findAll({
            where: { role: 'student', companyId },
            attributes: { exclude: ['password'] }
        });

        // Enrich with roadmap status
        const enrichedStudents = await Promise.all(students.map(async s => {
            const roadmap = await Roadmap.findOne({
                where: { studentId: s.id },
                order: [['createdAt', 'DESC']]
            });
            return {
                ...s.toJSON(),
                currentRoadmapStatus: roadmap ? roadmap.status : 'none'
            };
        }));

        res.json({ success: true, data: { students: enrichedStudents } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/mentor/roadmaps/pending:
 *   get:
 *     summary: Get roadmaps pending approval for this company
 *     tags: [Mentor Portal]
 *     responses:
 *       200:
 *         description: List of pending roadmaps
 */
router.get('/roadmaps/pending', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);

        const pendingRoadmaps = await Roadmap.findAll({
            where: { status: 'pending_approval' },
            include: [
                {
                    model: User,
                    as: 'student',
                    where: { companyId: user.companyId }, // Check student belongs to mentor's company
                    attributes: ['id', 'firstName', 'lastName', 'email']
                },
                { model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }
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

        // Logic check: ensure roadmap belongs to a student in mentor's company?
        // Assuming mentor only sees roadmaps from their company via GET /pending, but good to check.

        await roadmap.update({
            status: 'approved',
            mentorId: req.user.id, // Assigning the approving mentor
            approvedAt: new Date(),
            mentorComments: comments
        });

        // Unlock student access flags if needed
        await User.update({ hasApprovedRoadmap: true }, { where: { id: roadmap.studentId } });

        res.json({ success: true, message: 'Roadmap approved' });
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

// Checkup scheduling logic
// ... (Copied from previous mentor.routes.js)

/**
 * @swagger
 * /api/mentor/checkup/schedule:
 *   post:
 *     summary: Schedule a mentor checkup
 *     tags: [Mentor Portal]
 *     responses:
 *       201:
 *         description: Checkup scheduled
 */
router.post('/checkup/schedule', authenticate, authorize('mentor'), async (req, res) => {
    try {
        const { studentId, scheduledAt } = req.body;

        // Use Checkup model
        const checkup = await Checkup.create({
            studentId,
            mentorId: req.user.id,
            scheduledAt,
            status: 'scheduled'
        });

        res.status(201).json({ success: true, data: { checkup } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
