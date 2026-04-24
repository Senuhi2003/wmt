const pool = require('../db');

class Invoice {
    // CREATE - Create new invoice
    static async create(invoiceData) {
        const {
            invoice_number, user_id, user_type, created_by,
            invoice_date, due_date, subtotal, tax_rate,
            tax_amount, discount_amount, total_amount, notes
        } = invoiceData;

        const [result] = await pool.execute(
            `INSERT INTO invoices (
                invoice_number, user_id, user_type, created_by,
                invoice_date, due_date, subtotal, tax_rate,
                tax_amount, discount_amount, total_amount, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [invoice_number, user_id, user_type, created_by,
             invoice_date, due_date, subtotal, tax_rate,
             tax_amount, discount_amount, total_amount, notes]
        );
        return result.insertId;
    }

    // READ - Get all invoices
    static async findAll(filters = {}) {
        let query = `
            SELECT i.*, u.full_name as customer_name, u.email as customer_email 
            FROM invoices i 
            JOIN users u ON i.user_id = u.user_id 
            WHERE i.deleted_at IS NULL
        `;
        const values = [];

        if (filters.status && filters.status !== 'all') {
            query += ' AND i.status = ?';
            values.push(filters.status);
        }
        if (filters.user_id) {
            query += ' AND i.user_id = ?';
            values.push(filters.user_id);
        }
        if (filters.start_date && filters.end_date) {
            query += ' AND i.invoice_date BETWEEN ? AND ?';
            values.push(filters.start_date, filters.end_date);
        }

        query += ' ORDER BY i.created_at DESC';
        const [rows] = await pool.execute(query, values);
        return rows;
    }

    // READ - Get invoice by ID
    static async findById(id) {
        const [rows] = await pool.execute(
            `SELECT i.*, u.full_name as customer_name, u.email as customer_email
             FROM invoices i 
             JOIN users u ON i.user_id = u.user_id 
             WHERE i.invoice_id = ? AND i.deleted_at IS NULL`,
            [id]
        );
        
        if (rows.length > 0) {
            const [items] = await pool.execute(
                `SELECT * FROM invoice_items WHERE invoice_id = ?`,
                [id]
            );
            rows[0].items = items;
        }
        return rows[0];
    }

    // UPDATE - Update invoice
    static async update(id, updateData) {
        const { status, notes } = updateData;
        const [result] = await pool.execute(
            `UPDATE invoices SET status = ?, notes = ? WHERE invoice_id = ?`,
            [status, notes, id]
        );
        return result.affectedRows > 0;
    }

    // UPDATE - Update payment status
    static async updatePaymentStatus(id, amountPaid) {
        const [invoice] = await pool.execute(
            `SELECT total_amount FROM invoices WHERE invoice_id = ?`,
            [id]
        );
        
        if (invoice.length === 0) return false;
        
        const total = invoice[0].total_amount;
        let paymentStatus = 'unpaid';
        
        if (amountPaid >= total) paymentStatus = 'paid';
        else if (amountPaid > 0) paymentStatus = 'partial';
        
        const [result] = await pool.execute(
            `UPDATE invoices SET amount_paid = ?, payment_status = ? WHERE invoice_id = ?`,
            [amountPaid, paymentStatus, id]
        );
        return result.affectedRows > 0;
    }

    // DELETE - Soft delete
    static async delete(id) {
        const [result] = await pool.execute(
            `UPDATE invoices SET deleted_at = NOW() WHERE invoice_id = ?`,
            [id]
        );
        return result.affectedRows > 0;
    }

    // Get statistics
    static async getStats() {
        const [result] = await pool.execute(`
            SELECT 
                COUNT(*) as total_invoices,
                SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid_invoices,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_invoices,
                SUM(total_amount) as total_revenue,
                SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as collected_amount,
                SUM(CASE WHEN status = 'pending' THEN total_amount ELSE 0 END) as pending_amount
            FROM invoices WHERE deleted_at IS NULL
        `);
        return result[0];
    }
}

module.exports = Invoice;