// routes/payment.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = './uploads/receipts';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `receipt-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|pdf/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only images and PDF files are allowed'));
        }
    }
});

// POST /api/payment - Process payment with receipt upload
router.post('/', upload.single('receipt'), async (req, res) => {
    const db = req.db;
    
    try {
        const { invoiceId, customer, amount, paymentMethod } = req.body;
        const receiptFile = req.file;
        
        // Validation
        if (!invoiceId || !customer || !amount || !paymentMethod) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: invoiceId, customer, amount, paymentMethod'
            });
        }
        
        const paymentAmount = parseFloat(amount);
        if (isNaN(paymentAmount) || paymentAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment amount'
            });
        }
        
        // Check if invoice exists
        const [invoice] = await db.execute(
            'SELECT invoice_id, total_amount, amount_paid, status FROM invoices WHERE invoice_number = ?',
            [invoiceId]
        );
        
        if (invoice.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }
        
        const currentInvoice = invoice[0];
        const currentAmountPaid = currentInvoice.amount_paid || 0;
        const newAmountPaid = currentAmountPaid + paymentAmount;
        
        // Check if payment exceeds total amount
        if (newAmountPaid > currentInvoice.total_amount) {
            return res.status(400).json({
                success: false,
                message: `Payment amount exceeds remaining balance. Remaining: ${currentInvoice.total_amount - currentAmountPaid}`
            });
        }
        
        // Determine new payment status
        let newPaymentStatus = 'unpaid';
        if (newAmountPaid >= currentInvoice.total_amount) {
            newPaymentStatus = 'paid';
        } else if (newAmountPaid > 0) {
            newPaymentStatus = 'partial';
        }
        
        // Get a connection for transaction support
        const connection = await db.getConnection();
        try {
            // Start transaction
            await connection.beginTransaction();
            
            // Update invoice payment status and amount paid
            await connection.execute(
                'UPDATE invoices SET amount_paid = ?, payment_status = ? WHERE invoice_number = ?',
                [newAmountPaid, newPaymentStatus, invoiceId]
            );
            
            // Generate payment number
            const [lastPayment] = await connection.execute(
                'SELECT payment_number FROM payments ORDER BY payment_id DESC LIMIT 1'
            );
            let paymentNumber = 'PAY-001';
            if (lastPayment.length > 0 && lastPayment[0].payment_number) {
                const lastNum = parseInt(lastPayment[0].payment_number.split('-')[1]) || 0;
                paymentNumber = `PAY-${String(lastNum + 1).padStart(3, '0')}`;
            }
            
            // Insert payment record (matching actual table structure)
            const [paymentResult] = await connection.execute(
                `INSERT INTO payments 
                (payment_number, invoice_id, user_id, amount, payment_method, status, reference_number) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [paymentNumber, currentInvoice.invoice_id, 1, paymentAmount, paymentMethod, 'pending', `RECEIPT-${Date.now()}`]
            );
            
            // Commit transaction
            await connection.commit();
            
            res.status(201).json({
                success: true,
                message: 'Payment processed successfully',
                data: {
                    paymentId: paymentResult.insertId,
                    paymentNumber: paymentNumber,
                    invoiceId: invoiceId,
                    amountPaid: paymentAmount,
                    totalPaid: newAmountPaid,
                    remainingBalance: currentInvoice.total_amount - newAmountPaid,
                    paymentStatus: newPaymentStatus
                }
            });
        } catch (error) {
            // Rollback transaction on error
            await connection.rollback();
            throw error;
        } finally {
            await connection.release();
        }
        
    } catch (error) {
        console.error('Payment error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error: ' + error.message,
            error: error.message
        });
    }
});

// GET /api/payment/:invoiceId - Get payment details for an invoice
router.get('/:invoiceId', async (req, res) => {
    const db = req.db;
    const { invoiceId } = req.params;
    
    try {
        const [payments] = await db.execute(
            'SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date DESC',
            [invoiceId]
        );
        
        const [invoice] = await db.execute(
            'SELECT total_amount, amount_paid, status FROM invoices WHERE invoice_id = ?',
            [invoiceId]
        );
        
        res.status(200).json({
            success: true,
            data: {
                invoice: invoice[0] || null,
                payments: payments
            }
        });
    } catch (error) {
        console.error('Error fetching payment details:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// GET /api/payment/receipt/:paymentId - Download receipt
router.get('/receipt/:paymentId', async (req, res) => {
    const db = req.db;
    const { paymentId } = req.params;
    
    try {
        const [payment] = await db.execute(
            'SELECT receipt_path FROM payments WHERE payment_id = ?',
            [paymentId]
        );
        
        if (payment.length === 0 || !payment[0].receipt_path) {
            return res.status(404).json({
                success: false,
                message: 'Receipt not found'
            });
        }
        
        const filePath = path.join(__dirname, '..', payment[0].receipt_path);
        
        if (fs.existsSync(filePath)) {
            res.sendFile(filePath);
        } else {
            res.status(404).json({
                success: false,
                message: 'Receipt file not found'
            });
        }
    } catch (error) {
        console.error('Error downloading receipt:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;