const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { Field, Company } = require('../db/models');

/**
 * @swagger
 * tags:
 *   name: Fields
 *   description: Management of learning fields
 */

/**
 * @swagger
 * /api/fields:
 *   get:
 *     summary: Get all fields
 *     tags: [Fields]
 *     responses:
 *       200:
 *         description: List of fields
 */
router.get('/', async (req, res) => {
    try {
        const fields = await Field.findAll({
            include: [{
                model: Company,
                as: 'companies',
                attributes: ['id', 'name', 'description', 'monthlyPrice']
            }]
        });
        res.json({ success: true, data: { fields } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/fields:
 *   post:
 *     summary: Create a new field
 *     tags: [Fields]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               iconUrl:
 *                 type: string
 *     responses:
 *       201:
 *         description: Field created
 */
router.post('/', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { name, description, iconUrl } = req.body;

        const existingField = await Field.findOne({ where: { name } });
        if (existingField) {
            return res.status(400).json({ success: false, message: 'Field already exists' });
        }

        const field = await Field.create({ name, description, iconUrl });
        res.status(201).json({ success: true, data: { field } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/fields/{id}:
 *   put:
 *     summary: Update a field
 *     tags: [Fields]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               iconUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Field updated
 */
router.put('/:id', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, iconUrl } = req.body;

        const field = await Field.findByPk(id);
        if (!field) {
            return res.status(404).json({ success: false, message: 'Field not found' });
        }

        await field.update({ name, description, iconUrl });
        res.json({ success: true, data: { field } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/fields/{id}:
 *   delete:
 *     summary: Delete a field
 *     tags: [Fields]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Field deleted
 */
router.delete('/:id', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const field = await Field.findByPk(id);

        if (!field) {
            return res.status(404).json({ success: false, message: 'Field not found' });
        }

        // Check if field has companies
        const companiesCount = await Company.count({ where: { fieldId: id } });
        if (companiesCount > 0) {
            return res.status(400).json({ success: false, message: 'Cannot delete field with existing companies' });
        }

        await field.destroy();
        res.json({ success: true, message: 'Field deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
