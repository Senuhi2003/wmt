const pool = require('../db');
const Invoice = require('../models/invoice');
const { sendInvoiceEmail } = require('../utils/emailServices');

// ============================================
// HELPER VALIDATION FUNCTIONS
// ============================================

// Validate email format
const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

// Validate date format (YYYY-MM-DD)
const isValidDate = (date) => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) return false;
    const dateObj = new Date(date);
    return !isNaN(dateObj.getTime());
};

// Validate phone number
const isValidPhone = (phone) => {
    const phoneRegex = /^[0-9]{10}$/;
    return phoneRegex.test(phone.replace(/[^0-9]/g, ''));
};

// Check if user exists
const checkUserExists = async (userId) => {
    const [users] = await pool.execute(
        'SELECT user_id, user_type, email, full_name FROM users WHERE user_id = ? AND is_active = TRUE',
        [userId]
    );
    return users.length > 0 ? users[0] : null;
};

// Check if invoice exists
const checkInvoiceExists = async (invoiceId) => {
    const [invoices] = await pool.execute(
        'SELECT * FROM invoices WHERE invoice_id = ? AND deleted_at IS NULL',
        [invoiceId]
    );
    return invoices.length > 0 ? invoices[0] : null;
};

// Generate invoice number
const generateInvoiceNumber = async () => {
    const [lastInvoice] = await pool.execute(
        'SELECT invoice_number FROM invoices ORDER BY invoice_id DESC LIMIT 1'
    );
    
    if (lastInvoice.length === 0) {
        return 'INV-001';
    }
    
    const lastNum = parseInt(lastInvoice[0].invoice_number.split('-')[1]);
    return `INV-${String(lastNum + 1).padStart(3, '0')}`;
};

// ============================================
// CREATE - Create new invoice with validation
// ============================================
const createInvoice = async (req, res) => {
    try {
        const {
            user_id,
            user_type,
            customer_name,
            customer_email,
            invoice_date,
            due_date,
            items,
            tax_rate = 0,
            discount_amount = 0,
            notes
        } = req.body;

        // Array to collect all validation errors
        const errors = [];

        // ========== VALIDATION ==========

        // 1. Validate user_id - If not provided but customer info is, create user
        let finalUserId = user_id;
        
        if (!user_id) {
            errors.push('User ID is required');
        } else if (isNaN(user_id) || user_id <= 0) {
            errors.push('User ID must be a valid positive number');
        } else {
            // Check if user exists in database
            let user = await checkUserExists(user_id);
            if (!user) {
                // Try to create a new customer user if customer_name and customer_email are provided
                if (customer_name && customer_email && isValidEmail(customer_email)) {
                    try {
                        // First check if email already exists
                        const [existingUser] = await pool.execute(
                            'SELECT user_id FROM users WHERE email = ? AND is_active = TRUE',
                            [customer_email]
                        );
                        
                        if (existingUser.length > 0) {
                            // Use existing user
                            finalUserId = existingUser[0].user_id;
                            console.log(`✅ Using existing customer user with ID: ${finalUserId}`);
                        } else {
                            // Create new user
                            const [result] = await pool.execute(
                                `INSERT INTO users (username, email, password_hash, user_type, full_name, is_active) 
                                 VALUES (?, ?, ?, ?, ?, TRUE)`,
                                [customer_email.split('@')[0] + '_' + Date.now(), customer_email, 'hashed_password', 'customer', customer_name]
                            );
                            finalUserId = result.insertId;
                            console.log(`✅ New customer user created with ID: ${finalUserId}`);
                        }
                    } catch (insertError) {
                        // If user creation fails, return error
                        console.error('User creation error:', insertError);
                        errors.push('Failed to create/find customer user: ' + insertError.message);
                    }
                } else {
                    errors.push('User not found. Provide customer_name and customer_email to create a new user');
                }
            } else {
                finalUserId = user_id;
            }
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
        } else if (!isValidDate(invoice_date)) {
            errors.push('Invoice date must be in YYYY-MM-DD format');
        }

        // 4. Validate due_date
        if (!due_date) {
            errors.push('Due date is required');
        } else if (!isValidDate(due_date)) {
            errors.push('Due date must be in YYYY-MM-DD format');
        }

        // 5. Validate date relationship
        if (invoice_date && due_date && isValidDate(invoice_date) && isValidDate(due_date)) {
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

        // 9. Validate notes
        if (notes && notes.length > 1000) {
            errors.push('Notes cannot exceed 1000 characters');
        }

        // If validation errors exist, return them
        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors
            });
        }

        // ========== BUSINESS LOGIC ==========

        // Calculate totals
        let subtotal = 0;
        items.forEach(item => {
            subtotal += item.quantity * item.unit_price;
        });
        
        const tax_amount = subtotal * (tax_rate / 100);
        const total_amount = subtotal + tax_amount - (discount_amount || 0);

        // Check if total amount is positive
        if (total_amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Total amount must be greater than 0'
            });
        }
        
        // Generate invoice number
        const newNumber = await generateInvoiceNumber();
        
        // Create invoice
        const invoiceId = await Invoice.create({
            invoice_number: newNumber,
            user_id: finalUserId,
            user_type,
            created_by: req.body.created_by || 1,
            invoice_date,
            due_date,
            subtotal,
            tax_rate: tax_rate || 0,
            tax_amount,
            discount_amount: discount_amount || 0,
            total_amount,
            notes
        });
        
        // Insert invoice items
        for (const item of items) {
            await pool.execute(
                `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price)
                 VALUES (?, ?, ?, ?, ?)`,
                [invoiceId, item.description, item.quantity, 
                 item.unit_price, item.quantity * item.unit_price]
            );
        }
        
        res.status(201).json({
            success: true,
            message: 'Invoice created successfully',
            data: {
                invoice_id: invoiceId,
                invoice_number: newNumber,
                total_amount: total_amount,
                due_date: due_date
            }
        });
        
    } catch (error) {
        console.error('Create invoice error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// READ - Get all invoices with validation
// ============================================
const getInvoices = async (req, res) => {
    try {
        const { status, user_id, start_date, end_date, limit = 100, page = 1 } = req.query;
        
        // Validate pagination parameters
        if (limit && (isNaN(limit) || limit < 1 || limit > 500)) {
            return res.status(400).json({
                success: false,
                message: 'Limit must be between 1 and 500'
            });
        }
        
        if (page && (isNaN(page) || page < 1)) {
            return res.status(400).json({
                success: false,
                message: 'Page must be a positive number'
            });
        }
        
        // Validate date range
        if (start_date && !isValidDate(start_date)) {
            return res.status(400).json({
                success: false,
                message: 'Start date must be in YYYY-MM-DD format'
            });
        }
        
        if (end_date && !isValidDate(end_date)) {
            return res.status(400).json({
                success: false,
                message: 'End date must be in YYYY-MM-DD format'
            });
        }
        
        if (start_date && end_date && new Date(start_date) > new Date(end_date)) {
            return res.status(400).json({
                success: false,
                message: 'Start date must be before end date'
            });
        }
        
        const invoices = await Invoice.findAll({
            status,
            user_id,
            start_date,
            end_date,
            limit: parseInt(limit),
            page: parseInt(page)
        });
        
        res.json({ 
            success: true, 
            data: invoices,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit)
            }
        });
        
    } catch (error) {
        console.error('Get invoices error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// READ - Get single invoice with validation
// ============================================
const getInvoiceById = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Validate ID
        if (!id || isNaN(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid invoice ID. ID must be a positive number.'
            });
        }
        
        const invoice = await Invoice.findById(id);
        
        if (!invoice) {
            return res.status(404).json({ 
                success: false, 
                message: 'Invoice not found' 
            });
        }
        
        res.json({ success: true, data: invoice });
        
    } catch (error) {
        console.error('Get invoice error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// UPDATE - Update invoice with validation
// ============================================
const updateInvoice = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, notes } = req.body;
        
        const errors = [];
        
        // Validate ID
        if (!id || isNaN(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid invoice ID. ID must be a positive number.'
            });
        }
        
        // Check if invoice exists
        const invoice = await checkInvoiceExists(id);
        if (!invoice) {
            return res.status(404).json({ 
                success: false, 
                message: 'Invoice not found' 
            });
        }
        
        // Validate status
        if (status) {
            const validStatuses = ['draft', 'sent', 'paid', 'overdue', 'cancelled'];
            if (!validStatuses.includes(status)) {
                errors.push('Status must be one of: draft, sent, paid, overdue, cancelled');
            }
            
            // Business validation - Cannot update paid/cancelled invoices
            if (invoice.status === 'paid') {
                errors.push('Cannot update a paid invoice');
            }
            
            if (invoice.status === 'cancelled') {
                errors.push('Cannot update a cancelled invoice');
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
        
        const updated = await Invoice.update(id, { status, notes });
        
        res.json({
            success: true,
            message: 'Invoice updated successfully'
        });
        
    } catch (error) {
        console.error('Update invoice error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// DELETE - Delete invoice with validation
// ============================================
const deleteInvoice = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Validate ID
        if (!id || isNaN(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid invoice ID. ID must be a positive number.'
            });
        }
        
        // Check if invoice exists
        const invoice = await checkInvoiceExists(id);
        if (!invoice) {
            return res.status(404).json({ 
                success: false, 
                message: 'Invoice not found' 
            });
        }
        
        // Business validation - Cannot delete paid invoices
        if (invoice.status === 'paid') {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete a paid invoice'
            });
        }
        
        const deleted = await Invoice.delete(id);
        
        res.json({
            success: true,
            message: 'Invoice deleted successfully'
        });
        
    } catch (error) {
        console.error('Delete invoice error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// DASHBOARD STATISTICS
// ============================================
const getDashboardStats = async (req, res) => {
    try {
        const stats = await Invoice.getStats();
        
        // Get recent invoices
        const recentInvoices = await Invoice.findAll({});
        
        res.json({
            success: true,
            data: {
                total_revenue: stats.total_revenue || 0,
                total_invoices: stats.total_invoices || 0,
                paid_invoices: stats.paid_invoices || 0,
                pending_invoices: stats.pending_invoices || 0,
                overdue_invoices: stats.overdue_invoices || 0,
                recent_invoices: recentInvoices.slice(0, 5)
            }
        });
        
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// SEND EMAIL - Send invoice to customer
// ============================================
const sendEmail = async (req, res) => {
    try {
        const { id } = req.params;
        const { custom_message } = req.body;
        
        const errors = [];
        
        // Validate ID
        if (!id || isNaN(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid invoice ID. ID must be a positive number.'
            });
        }
        
        // Validate custom message length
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
        
        const invoice = await Invoice.findById(id);
        if (!invoice) {
            return res.status(404).json({ 
                success: false, 
                message: 'Invoice not found' 
            });
        }
        
        // Validate customer email exists
        if (!invoice.customer_email) {
            return res.status(400).json({
                success: false,
                message: 'Customer email is missing. Cannot send invoice.'
            });
        }
        
        // Validate email format
        if (!isValidEmail(invoice.customer_email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid customer email format. Please update customer email.'
            });
        }
        
        const emailResult = await sendInvoiceEmail({
            to: invoice.customer_email,
            to_name: invoice.customer_name,
            invoice: invoice,
            customMessage: custom_message
        });
        
        // Handle email result
        if (emailResult.success) {
            // Update invoice status to 'sent' if it was draft
            if (invoice.status === 'draft') {
                await Invoice.update(id, { status: 'sent' });
            }
            
            res.json({
                success: true,
                message: `Invoice sent successfully to ${invoice.customer_email}`,
                email_result: emailResult
            });
        } else if (emailResult.skip_reason === 'email_not_configured') {
            // Email not configured - this is a warning, not an error
            res.status(200).json({
                success: false,
                message: emailResult.message,
                warning: true,
                skip_reason: 'email_not_configured'
            });
        } else {
            // Email sending failed
            res.status(500).json({ 
                success: false, 
                message: emailResult.message || 'Failed to send email. Please check email configuration.',
                error: emailResult.message
            });
        }
        
    } catch (error) {
        console.error('Send email error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            error: error.message 
        });
    }
};

// ============================================
// EXPORT ALL FUNCTIONS
// ============================================
module.exports = {
    createInvoice,
    getInvoices,
    getInvoiceById,
    updateInvoice,
    deleteInvoice,
    getDashboardStats,
    sendEmail
};