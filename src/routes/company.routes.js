const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { Company, Field } = require('../db/models');

/**
 * @swagger
 * tags:
 *   name: Companies
 *   description: Management of companies (programs)
 */

/**
 * @swagger
 * /api/companies:
 *   get:
 *     summary: Get all companies (optionally filter by fieldId)
 *     tags: [Companies]
 *     parameters:
 *       - in: query
 *         name: fieldId
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of companies
 */
router.get('/', async (req, res) => {
    try {
        const { fieldId } = req.query;
        const where = fieldId ? { fieldId } : {};

        const companies = await Company.findAll({
            where,
            include: [{
                model: Field,
                as: 'field',
                attributes: ['id', 'name']
            }]
        });
        res.json({ success: true, data: { companies } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/companies:
 *   post:
 *     summary: Create a new company
 *     tags: [Companies]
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
 *               - fieldId
 *               - monthlyPrice
 *             properties:
 *               fieldId:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               monthlyPrice:
 *                 type: number
 *               guidanceDocument:
 *                 type: string
 *     responses:
 *       201:
 *         description: Company created
 */
router.post('/', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { fieldId, name, description, monthlyPrice, guidanceDocument } = req.body;

        const existingCompany = await Company.findOne({ where: { name } });
        if (existingCompany) {
            return res.status(400).json({ success: false, message: 'Company already exists' });
        }

        const company = await Company.create({
            fieldId,
            name,
            description,
            monthlyPrice,
            guidanceDocument
        });

        res.status(201).json({ success: true, data: { company } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/companies/{id}:
 *   put:
 *     summary: Update a company
 *     tags: [Companies]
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
 *               fieldId:
 *                 type: string
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               monthlyPrice:
 *                 type: number
 *               guidanceDocument:
 *                 type: string
 *     responses:
 *       200:
 *         description: Company updated
 */
router.put('/:id', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { fieldId, name, description, monthlyPrice, guidanceDocument } = req.body;

        const company = await Company.findByPk(id);
        if (!company) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        await company.update({
            fieldId,
            name,
            description,
            monthlyPrice,
            guidanceDocument
        });

        res.json({ success: true, data: { company } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

/**
 * @swagger
 * /api/companies/{id}:
 *   delete:
 *     summary: Delete a company
 *     tags: [Companies]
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
 *         description: Company deleted
 */
router.delete('/:id', authenticate, authorize('super_admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const company = await Company.findByPk(id);

        if (!company) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        // Logic check: prevent deletion if active users/payments exist could be added here

        await company.destroy();
        res.json({ success: true, message: 'Company deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
});

module.exports = router;
