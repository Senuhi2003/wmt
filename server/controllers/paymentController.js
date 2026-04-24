const pool = require('../db');

// Map frontend payment methods to database values
const mapPaymentMethod = (method) => {
    if (!method) return 'cash';
    
    const methodMap = {
        'cash': 'cash',
        'Cash': 'cash',
        'card': 'card',
        'Card': 'card',
        'Card Payment': 'card',
        'credit_card': 'card',
        'Credit Card': 'card',
        'bank_transfer': 'bank_transfer',
        'Bank Transfer': 'bank_transfer',
        'bank transfer': 'bank_transfer',
        'digital_wallet': 'cash',
        'online_transfer': 'bank_transfer'
    };
    
    const mapped = methodMap[method];
    console.log(`Payment method mapping: "${method}" → "${mapped || 'cash'}"`);
    return mapped || 'cash';
};

// Generate payment number
const generatePaymentNumber = async () => {
    const [rows] = await pool.execute(
        'SELECT payment_number FROM payments ORDER BY payment_id DESC LIMIT 1'
    );
    
    if (rows.length === 0) return 'PAY-001';
    
    const lastNum = parseInt(rows[0].payment_number.split('-')[1]);
    return `PAY-${String(lastNum + 1).padStart(3, '0')}`;
};

// CREATE - Make a payment
const createPayment = async (req, res) => {
    try {
        const {
            invoice_id,
            user_id,
            amount,
            payment_method,
            reference_number,
            notes
        } = req.body;

        const errors = [];

        // Validation
        if (!invoice_id) errors.push('Invoice ID is required');
        if (!user_id) errors.push('Customer name is required');
        if (!amount || amount <= 0) errors.push('Valid payment amount is required');
        if (!payment_method) errors.push('Payment method is required');

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors
            });
        }

        // Map payment method BEFORE database insert
        const dbPaymentMethod = mapPaymentMethod(payment_method);
        console.log(`Final payment method for DB: "${dbPaymentMethod}"`);

        // Check if invoice exists
        const [invoices] = await pool.execute(
            'SELECT * FROM invoices WHERE deleted_at IS NULL AND (invoice_id = ? OR invoice_number = ?)',
            [invoice_id, invoice_id]
        );

        if (invoices.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found. Please enter a valid Invoice ID'
            });
        }

        const invoice = invoices[0];
        
        // Check if amount matches invoice total
        if (parseFloat(amount) !== parseFloat(invoice.total_amount)) {
            return res.status(400).json({
                success: false,
                message: `Payment amount must match invoice total: LKR ${invoice.total_amount}`
            });
        }

        // Generate payment number
        const payment_number = await generatePaymentNumber();

        // Insert payment with CORRECT payment method
        const [result] = await pool.execute(
            `INSERT INTO payments (
                payment_number, invoice_id, user_id, amount, 
                payment_method, status, reference_number, notes, payment_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [payment_number, invoice.invoice_id, user_id, amount, 
             dbPaymentMethod, 'pending', reference_number || null, notes || null]
        );

        // Update invoice status to paid
        await pool.execute(
            `UPDATE invoices SET status = 'paid' WHERE invoice_id = ?`,
            [invoice.invoice_id]
        );

        res.status(201).json({
            success: true,
            message: 'Payment processed successfully',
            data: {
                payment_id: result.insertId,
                payment_number: payment_number,
                amount: amount,
                status: 'pending',
                payment_method: dbPaymentMethod
            }
        });

    } catch (error) {
        console.error('Create payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// READ - Get all payments
const getPayments = async (req, res) => {
    try {
        const [payments] = await pool.execute(`
            SELECT p.*, i.invoice_number, u.full_name as customer_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.invoice_id
            JOIN users u ON p.user_id = u.user_id
            ORDER BY p.payment_date DESC
        `);
        
        res.json({
            success: true,
            data: payments
        });
        
    } catch (error) {
        console.error('Get payments error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// UPDATE - Update payment status
const updatePaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, verified_by } = req.body;
        
        const validStatuses = ['pending', 'verified', 'rejected', 'refunded', 'completed', 'failed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
            });
        }
        
        const [result] = await pool.execute(
            `UPDATE payments 
             SET status = ?, verified_by = ?, verified_at = NOW() 
             WHERE payment_id = ?`,
            [status, verified_by, id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found'
            });
        }
        
        if (status === 'verified') {
            const [payment] = await pool.execute(
                'SELECT invoice_id FROM payments WHERE payment_id = ?',
                [id]
            );
            if (payment.length > 0) {
                await pool.execute(
                    `UPDATE invoices SET status = 'paid', payment_status = 'paid' 
                     WHERE invoice_id = ?`,
                    [payment[0].invoice_id]
                );
            }
        }
        
        res.json({
            success: true,
            message: `Payment status updated to ${status}`
        });
        
    } catch (error) {
        console.error('Update payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

module.exports = {
    createPayment,
    getPayments,
    updatePaymentStatus
};