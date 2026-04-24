const express = require('express');
const router = express.Router();
const pool = require('../db');

// Get all commissions
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT c.*, u.full_name as affiliate_name, u.email as affiliate_email
            FROM commissions c
            LEFT JOIN users u ON c.affiliate_id = u.user_id
            ORDER BY c.created_at DESC
        `);
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('Get commission error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Create commission
router.post('/', async (req, res) => {
    try {
        const { affiliate_id, invoice_id, amount, rate, level, earned_date } = req.body;
        const commission_number = `COM-${Date.now()}`;
        
        const [result] = await pool.execute(
            `INSERT INTO commissions (commission_number, affiliate_id, invoice_id, amount, rate, level, earned_date)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [commission_number, affiliate_id, invoice_id, amount, rate, level, earned_date]
        );
        
        res.status(201).json({
            success: true,
            message: 'Commission created',
            commission_id: result.insertId
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update commission status
router.put('/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, paid_date } = req.body;
        
        await pool.execute(
            `UPDATE commissions SET status = ?, paid_date = ? WHERE commission_id = ?`,
            [status, paid_date || new Date(), id]
        );
        
        res.json({ success: true, message: 'Commission status updated' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;