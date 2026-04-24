const express = require('express');
const router = express.Router();
const {
    createInvoice,
    getInvoices,
    getInvoiceById,
    updateInvoice,
    deleteInvoice,
    sendEmail
} = require('../controllers/invoiceController');

// ============================================
// VALIDATION MIDDLEWARE
// ============================================

// Validate Invoice ID (for URL parameters)
const validateInvoiceId = (req, res, next) => {
    const { id } = req.params;
    
    if (!id) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: ['Invoice ID is required']
        });
    }
    
    if (isNaN(id) || id <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: ['Invoice ID must be a valid positive number']
        });
    }
    
    next();
};

// Validate Create Invoice Request
const validateCreateInvoice = (req, res, next) => {
    const {
        user_id,
        user_type,
        invoice_date,
        due_date,
        items,
        tax_rate,
        discount_amount,
        notes
    } = req.body;

    const errors = [];

    // 1. Validate user_id
    if (!user_id) {
        errors.push('User ID is required');
    } else if (isNaN(user_id) || user_id <= 0) {
        errors.push('User ID must be a valid positive number');
    }

    // 2. Validate user_type
    if (!user_type) {
        errors.push('User type is required');
    } else if (!['customer', 'supplier', 'workshop'].includes(user_type)) {
        errors.push('User type must be one of: customer, supplier, workshop');
    }

    // 3. Validate invoice_date
    if (!invoice_date) {
        errors.push('Invoice date is required');
    } else {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(invoice_date)) {
            errors.push('Invoice date must be in YYYY-MM-DD format');
        } else {
            const dateObj = new Date(invoice_date);
            if (isNaN(dateObj.getTime())) {
                errors.push('Invalid invoice date');
            }
        }
    }

    // 4. Validate due_date
    if (!due_date) {
        errors.push('Due date is required');
    } else {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(due_date)) {
            errors.push('Due date must be in YYYY-MM-DD format');
        } else {
            const dateObj = new Date(due_date);
            if (isNaN(dateObj.getTime())) {
                errors.push('Invalid due date');
            }
        }
    }

    // 5. Validate date relationship
    if (invoice_date && due_date && !errors.includes('Invalid invoice date') && !errors.includes('Invalid due date')) {
        const invoiceDateObj = new Date(invoice_date);
        const dueDateObj = new Date(due_date);
        
        if (invoiceDateObj > dueDateObj) {
            errors.push('Due date must be after or equal to invoice date');
        }
    }

    // 6. Validate items
    if (!items) {
        errors.push('Items are required');
    } else if (!Array.isArray(items)) {
        errors.push('Items must be an array');
    } else if (items.length === 0) {
        errors.push('At least one item is required');
    } else {
        items.forEach((item, index) => {
            if (!item.description || item.description.trim() === '') {
                errors.push(`Item ${index + 1}: Description is required`);
            } else if (item.description.length > 255) {
                errors.push(`Item ${index + 1}: Description cannot exceed 255 characters`);
            }
            
            if (!item.quantity) {
                errors.push(`Item ${index + 1}: Quantity is required`);
            } else if (isNaN(item.quantity) || item.quantity < 1) {
                errors.push(`Item ${index + 1}: Quantity must be at least 1`);
            } else if (item.quantity > 9999) {
                errors.push(`Item ${index + 1}: Quantity cannot exceed 9999`);
            }
            
            if (item.unit_price === undefined || item.unit_price === null) {
                errors.push(`Item ${index + 1}: Unit price is required`);
            } else if (isNaN(item.unit_price) || item.unit_price < 0) {
                errors.push(`Item ${index + 1}: Unit price must be a positive number`);
            } else if (item.unit_price > 9999999) {
                errors.push(`Item ${index + 1}: Unit price cannot exceed 9,999,999`);
            }
        });
    }

    // 7. Validate tax_rate
    if (tax_rate !== undefined && tax_rate !== null) {
        if (isNaN(tax_rate)) {
            errors.push('Tax rate must be a number');
        } else if (tax_rate < 0) {
            errors.push('Tax rate cannot be negative');
        } else if (tax_rate > 100) {
            errors.push('Tax rate cannot exceed 100%');
        }
    }

    // 8. Validate discount_amount
    if (discount_amount !== undefined && discount_amount !== null) {
        if (isNaN(discount_amount)) {
            errors.push('Discount amount must be a number');
        } else if (discount_amount < 0) {
            errors.push('Discount amount cannot be negative');
        }
    }

    // 9. Validate notes (optional)
    if (notes && notes.length > 1000) {
        errors.push('Notes cannot exceed 1000 characters');
    }

    // If errors exist, return them
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

// Validate Update Invoice Request
const validateUpdateInvoice = (req, res, next) => {
    const { status, notes } = req.body;
    const errors = [];

    // Validate status
    if (status) {
        if (!['draft', 'sent', 'paid', 'overdue', 'cancelled'].includes(status)) {
            errors.push('Status must be one of: draft, sent, paid, overdue, cancelled');
        }
    }

    // Validate notes
    if (notes && notes.length > 1000) {
        errors.push('Notes cannot exceed 1000 characters');
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

// Validate Send Email Request
const validateSendEmail = (req, res, next) => {
    const { custom_message } = req.body;
    const errors = [];

    // Validate custom message (optional)
    if (custom_message && custom_message.length > 5000) {
        errors.push('Message cannot exceed 5000 characters');
    }

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors
        });
    }

    next();
};

// ============================================
// ROUTES WITH VALIDATION
// ============================================

// CREATE - Create new invoice (with validation)
router.post('/', validateCreateInvoice, createInvoice);

// READ - Get all invoices (no validation needed)
router.get('/', getInvoices);

// READ - Get single invoice by ID (with ID validation)
router.get('/:id', validateInvoiceId, getInvoiceById);

// UPDATE - Update invoice (with ID and body validation)
router.put('/:id', validateInvoiceId, validateUpdateInvoice, updateInvoice);

// DELETE - Delete invoice (with ID validation)
router.delete('/:id', validateInvoiceId, deleteInvoice);

// Send email - Send invoice to customer (with ID and body validation)
router.post('/:id/send-email', validateInvoiceId, validateSendEmail, sendEmail);

module.exports = router;