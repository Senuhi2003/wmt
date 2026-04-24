const nodemailer = require('nodemailer');

// Check if email is properly configured
const isEmailConfigured = () => {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;
    
    // Check if credentials are set and not placeholder values
    return user && pass && 
           !user.includes('your_email') && 
           !pass.includes('your_app_password');
};

// Configure email transporter
let transporter = null;

if (isEmailConfigured()) {
    transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: false,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });
    console.log('✅ Email service configured');
} else {
    console.warn('⚠️  Email service not configured. Set EMAIL_USER and EMAIL_PASS in .env file to enable email sending');
}

// Generate invoice HTML
const generateInvoiceHTML = (invoice) => {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
                .invoice-container { max-width: 800px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
                .invoice-header { background: linear-gradient(135deg, #1e3c72, #2a5298); color: white; padding: 30px; text-align: center; }
                .invoice-header h1 { margin: 0; font-size: 28px; }
                .invoice-body { padding: 30px; }
                .invoice-info { display: flex; justify-content: space-between; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #eee; }
                .info-section h3 { margin: 0 0 10px; color: #2a5298; }
                .info-section p { margin: 5px 0; color: #666; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
                th, td { padding: 12px; text-align: left; border-bottom: 1px solid #dee2e6; }
                .text-right { text-align: right; }
                .summary { max-width: 300px; margin-left: auto; }
                .summary-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
                .summary-row.total { border-top: 2px solid #2a5298; border-bottom: none; font-weight: bold; font-size: 18px; margin-top: 10px; padding-top: 10px; }
                .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; background: #fff3cd; color: #856404; }
                .invoice-footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; }
            </style>
        </head>
        <body>
            <div class="invoice-container">
                <div class="invoice-header">
                    <h1>CAPWIS INVOICE</h1>
                    <p>Centralized Auto-Parts and Workshop Inquiry System</p>
                </div>
                <div class="invoice-body">
                    <div class="invoice-info">
                        <div class="info-section">
                            <h3>Bill To:</h3>
                            <p><strong>${invoice.customer_name}</strong></p>
                            <p>${invoice.customer_email}</p>
                        </div>
                        <div class="info-section">
                            <h3>Invoice Details:</h3>
                            <p><strong>Invoice Number:</strong> ${invoice.invoice_number}</p>
                            <p><strong>Invoice Date:</strong> ${invoice.invoice_date}</p>
                            <p><strong>Due Date:</strong> ${invoice.due_date}</p>
                            <p><strong>Status:</strong> <span class="status-badge">${invoice.status.toUpperCase()}</span></p>
                        </div>
                    </div>
                    
                    <table>
                        <thead>
                            <tr><th>Description</th><th class="text-right">Quantity</th><th class="text-right">Unit Price</th><th class="text-right">Total</th></tr>
                        </thead>
                        <tbody>
                            ${invoice.items && invoice.items.map(item => `
                            <tr>
                                <td>${item.description}</td>
                                <td class="text-right">${item.quantity}</td>
                                <td class="text-right">$${parseFloat(item.unit_price).toLocaleString()}</td>
                                <td class="text-right">$${(item.quantity * item.unit_price).toLocaleString()}</td>
                            </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    
                    <div class="summary">
                        <div class="summary-row"><span>Subtotal:</span><span>$${parseFloat(invoice.subtotal).toLocaleString()}</span></div>
                        <div class="summary-row"><span>Tax (${invoice.tax_rate}%):</span><span>$${parseFloat(invoice.tax_amount).toLocaleString()}</span></div>
                        <div class="summary-row"><span>Discount:</span><span>$${parseFloat(invoice.discount_amount).toLocaleString()}</span></div>
                        <div class="summary-row total"><span>Total:</span><span>$${parseFloat(invoice.total_amount).toLocaleString()}</span></div>
                    </div>
                </div>
                <div class="invoice-footer">
                    <p>Thank you for your business!</p>
                    <p>CAPWIS Auto Parts | 123 Main Street, Colombo, Sri Lanka | +94 11 234 5678</p>
                    <p>This is a computer-generated invoice. No signature required.</p>
                </div>
            </div>
        </body>
        </html>
    `;
};

// Send invoice email
const sendInvoiceEmail = async ({ to, to_name, invoice, customMessage }) => {
    try {
        // Check if email is configured
        if (!isEmailConfigured() || !transporter) {
            console.warn('⚠️  Email not configured. Configure EMAIL_USER and EMAIL_PASS in .env file');
            return {
                success: false,
                message: 'Email service is not configured. Please contact administrator to set up email sending.',
                skip_reason: 'email_not_configured'
            };
        }

        const invoiceHTML = generateInvoiceHTML(invoice);
        
        const mailOptions = {
            from: process.env.EMAIL_FROM || 'CAPWIS <noreply@capwis.com>',
            to: to,
            subject: `Invoice ${invoice.invoice_number} from CAPWIS Auto Parts`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
                    <div style="background: linear-gradient(135deg, #1e3c72, #2a5298); padding: 20px; text-align: center; color: white;">
                        <h2>CAPWIS Auto Parts</h2>
                        <p>Centralized Auto-Parts and Workshop Inquiry System</p>
                    </div>
                    <div style="padding: 20px; background: white;">
                        <p style="white-space: pre-line;">${customMessage || `Dear ${to_name},\n\nPlease find your invoice attached below.`}</p>
                        <br>
                        ${invoiceHTML}
                    </div>
                    <div style="background: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #666;">
                        <p>This is an automated email from CAPWIS. Please do not reply to this email.</p>
                        <p>&copy; 2024 CAPWIS - All Rights Reserved</p>
                    </div>
                </div>
            `
        };
        
        const info = await transporter.sendMail(mailOptions);
        console.log('✅ Email sent:', info.messageId);
        return {
            success: true,
            message: 'Email sent successfully',
            messageId: info.messageId
        };
    } catch (error) {
        console.error('❌ Email error:', error.message);
        return {
            success: false,
            message: 'Failed to send email: ' + error.message
        };
    }
};

module.exports = { sendInvoiceEmail };