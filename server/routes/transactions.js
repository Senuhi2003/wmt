const express = require('express');
const router = express.Router();

// Get all transactions
router.get('/', async (req, res) => {
    try {
        const db = req.db;
        const [rows] = await db.execute(`
            SELECT * FROM transactions
            ORDER BY created_at DESC
            LIMIT 100
        `);
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get transaction by ID
router.get('/:id', async (req, res) => {
    try {
        const db = req.db;
        const { id } = req.params;
        const [rows] = await db.execute(`
            SELECT * FROM transactions
            WHERE transaction_id = ?
        `, [id]);
        
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found'
            });
        }
        
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error('Get transaction error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Create transaction
router.post('/', async (req, res) => {
    try {
        const db = req.db;
        const { type, entity_type, entity_id, amount, description, user_id, status } = req.body;
        
        const [result] = await db.execute(`
            INSERT INTO transactions 
            (type, entity_type, entity_id, amount, description, user_id, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [type, entity_type, entity_id, amount, description, user_id, status]);
        
        res.status(201).json({
            success: true,
            message: 'Transaction created',
            transaction_id: result.insertId
        });
    } catch (error) {
        console.error('Create transaction error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
