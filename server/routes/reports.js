// routes/reports.js
const express = require('express');
const router = express.Router();
const pool = require('../db');

// ============================================
// 1. REVENUE REPORT
// ============================================
router.get('/revenue', async (req, res) => {
    try {
        const { start_date, end_date, period = 'monthly' } = req.query;
        
        let dateFormat = '%Y-%m';
        if (period === 'daily') dateFormat = '%Y-%m-%d';
        if (period === 'monthly') dateFormat = '%Y-%m';
        if (period === 'yearly') dateFormat = '%Y';
        
        // Get revenue by period
        const [revenueData] = await pool.execute(`
            SELECT 
                DATE_FORMAT(payment_date, ?) as period,
                SUM(amount) as total_income,
                COUNT(*) as transaction_count
            FROM payments
            WHERE status = 'verified'
            ${start_date && end_date ? 'AND payment_date BETWEEN ? AND ?' : ''}
            GROUP BY DATE_FORMAT(payment_date, ?)
            ORDER BY payment_date ASC
        `, [dateFormat, start_date, end_date, dateFormat]);
        
        // Get total revenue
        const [totalRevenue] = await pool.execute(`
            SELECT 
                COALESCE(SUM(amount), 0) as total,
                COUNT(*) as count
            FROM payments
            WHERE status = 'verified'
            ${start_date && end_date ? 'AND payment_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get pending amount
        const [pendingAmount] = await pool.execute(`
            SELECT COALESCE(SUM(total_amount), 0) as pending_total
            FROM invoices
            WHERE status = 'pending'
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get paid invoices count
        const [paidInvoices] = await pool.execute(`
            SELECT COUNT(*) as count
            FROM invoices
            WHERE status = 'paid'
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        res.json({
            success: true,
            data: {
                revenue_by_period: revenueData,
                total_revenue: totalRevenue[0].total,
                total_transactions: totalRevenue[0].count,
                pending_amount: pendingAmount[0].pending_total,
                paid_invoices_count: paidInvoices[0].count
            }
        });
        
    } catch (error) {
        console.error('Revenue report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 2. PENDING PAYMENTS REPORT
// ============================================
router.get('/pending-payments', async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        
        // Get pending invoices list
        const [pendingInvoices] = await pool.execute(`
            SELECT 
                i.invoice_id,
                i.invoice_number,
                i.total_amount,
                i.due_date,
                i.invoice_date,
                u.full_name as customer_name,
                u.email as customer_email,
                u.phone as customer_phone,
                DATEDIFF(CURDATE(), i.due_date) as days_overdue
            FROM invoices i
            JOIN users u ON i.user_id = u.user_id
            WHERE i.status = 'pending'
            ${start_date && end_date ? 'AND i.invoice_date BETWEEN ? AND ?' : ''}
            ORDER BY i.due_date ASC
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get total pending amount
        const [totalPending] = await pool.execute(`
            SELECT 
                COALESCE(SUM(total_amount), 0) as total_pending,
                COUNT(*) as pending_count
            FROM invoices
            WHERE status = 'pending'
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get overdue invoices
        const [overdueInvoices] = await pool.execute(`
            SELECT COUNT(*) as overdue_count,
                   COALESCE(SUM(total_amount), 0) as overdue_amount
            FROM invoices
            WHERE status = 'pending' AND due_date < CURDATE()
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        res.json({
            success: true,
            data: {
                pending_invoices: pendingInvoices,
                total_pending_amount: totalPending[0].total_pending,
                pending_count: totalPending[0].pending_count,
                overdue_count: overdueInvoices[0].overdue_count,
                overdue_amount: overdueInvoices[0].overdue_amount
            }
        });
        
    } catch (error) {
        console.error('Pending payments report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 3. INVOICE REPORT
// ============================================
router.get('/invoices', async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        
        // Get invoice summary by status
        const [invoiceSummary] = await pool.execute(`
            SELECT 
                status,
                COUNT(*) as count,
                COALESCE(SUM(total_amount), 0) as total_amount
            FROM invoices
            WHERE 1=1
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
            GROUP BY status
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get all invoices with details
        const [allInvoices] = await pool.execute(`
            SELECT 
                i.*,
                u.full_name as customer_name,
                u.email as customer_email,
                (SELECT COUNT(*) FROM invoice_items WHERE invoice_id = i.invoice_id) as item_count
            FROM invoices i
            JOIN users u ON i.user_id = u.user_id
            WHERE 1=1
            ${start_date && end_date ? 'AND i.invoice_date BETWEEN ? AND ?' : ''}
            ORDER BY i.created_at DESC
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Get sent vs not sent
        const [sentStatus] = await pool.execute(`
            SELECT 
                SUM(CASE WHEN status IN ('sent', 'paid') THEN 1 ELSE 0 END) as sent_count,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as not_sent_count
            FROM invoices
            WHERE 1=1
            ${start_date && end_date ? 'AND invoice_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        res.json({
            success: true,
            data: {
                summary: invoiceSummary,
                invoices: allInvoices,
                sent_count: sentStatus[0].sent_count,
                not_sent_count: sentStatus[0].not_sent_count,
                total_invoices: allInvoices.length
            }
        });
        
    } catch (error) {
        console.error('Invoice report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 4. PAYMENT REPORT
// ============================================
router.get('/payments', async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        
        // Get all payments with details
        const [allPayments] = await pool.execute(`
            SELECT 
                p.*,
                i.invoice_number,
                u.full_name as customer_name,
                u.email as customer_email
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.invoice_id
            JOIN users u ON p.user_id = u.user_id
            WHERE 1=1
            ${start_date && end_date ? 'AND p.payment_date BETWEEN ? AND ?' : ''}
            ORDER BY p.payment_date DESC
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Payment methods breakdown
        const [paymentMethods] = await pool.execute(`
            SELECT 
                payment_method,
                COUNT(*) as count,
                COALESCE(SUM(amount), 0) as total_amount
            FROM payments
            WHERE status = 'verified'
            ${start_date && end_date ? 'AND payment_date BETWEEN ? AND ?' : ''}
            GROUP BY payment_method
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Payment status breakdown
        const [paymentStatus] = await pool.execute(`
            SELECT 
                status,
                COUNT(*) as count,
                COALESCE(SUM(amount), 0) as total_amount
            FROM payments
            WHERE 1=1
            ${start_date && end_date ? 'AND payment_date BETWEEN ? AND ?' : ''}
            GROUP BY status
        `, start_date && end_date ? [start_date, end_date] : []);
        
        res.json({
            success: true,
            data: {
                all_payments: allPayments,
                payment_methods: paymentMethods,
                payment_status: paymentStatus,
                total_payments: allPayments.length,
                total_amount: allPayments.reduce((sum, p) => sum + p.amount, 0)
            }
        });
        
    } catch (error) {
        console.error('Payment report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 5. CUSTOMER REPORT
// ============================================
router.get('/customers', async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        
        // Top paying customers
        const [topCustomers] = await pool.execute(`
            SELECT 
                u.user_id,
                u.full_name as customer_name,
                u.email,
                u.phone,
                COUNT(DISTINCT i.invoice_id) as invoice_count,
                COALESCE(SUM(p.amount), 0) as total_spent,
                MAX(p.payment_date) as last_payment_date
            FROM users u
            LEFT JOIN invoices i ON u.user_id = i.user_id
            LEFT JOIN payments p ON i.invoice_id = p.invoice_id AND p.status = 'verified'
            WHERE u.user_type = 'customer'
            ${start_date && end_date ? 'AND p.payment_date BETWEEN ? AND ?' : ''}
            GROUP BY u.user_id
            HAVING total_spent > 0
            ORDER BY total_spent DESC
            LIMIT 10
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Active customers (made payment in last 30 days)
        const [activeCustomers] = await pool.execute(`
            SELECT COUNT(DISTINCT u.user_id) as active_count
            FROM users u
            JOIN invoices i ON u.user_id = i.user_id
            JOIN payments p ON i.invoice_id = p.invoice_id
            WHERE u.user_type = 'customer'
            AND p.status = 'verified'
            AND p.payment_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        `);
        
        // Overdue customers
        const [overdueCustomers] = await pool.execute(`
            SELECT 
                u.user_id,
                u.full_name as customer_name,
                u.email,
                u.phone,
                COUNT(i.invoice_id) as overdue_invoice_count,
                COALESCE(SUM(i.total_amount), 0) as overdue_amount
            FROM users u
            JOIN invoices i ON u.user_id = i.user_id
            WHERE u.user_type = 'customer'
            AND i.status = 'pending'
            AND i.due_date < CURDATE()
            GROUP BY u.user_id
            ORDER BY overdue_amount DESC
        `);
        
        // Customer statistics
        const [customerStats] = await pool.execute(`
            SELECT 
                COUNT(*) as total_customers,
                SUM(CASE WHEN u.is_active = 1 THEN 1 ELSE 0 END) as active_customers
            FROM users u
            WHERE u.user_type = 'customer'
        `);
        
        res.json({
            success: true,
            data: {
                top_customers: topCustomers,
                active_customers_count: activeCustomers[0].active_count,
                overdue_customers: overdueCustomers,
                total_customers: customerStats[0].total_customers,
                active_customers_total: customerStats[0].active_customers,
                stats: {
                    total_customers: customerStats[0].total_customers,
                    active_customers: customerStats[0].active_customers,
                    overdue_customers_count: overdueCustomers.length
                }
            }
        });
        
    } catch (error) {
        console.error('Customer report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 6. COMMISSION REPORT
// ============================================
router.get('/commissions', async (req, res) => {
    try {
        const { start_date, end_date } = req.query;
        
        // Commission summary
        const [commissionSummary] = await pool.execute(`
            SELECT 
                status,
                COUNT(*) as count,
                COALESCE(SUM(amount), 0) as total_amount
            FROM commissions
            WHERE 1=1
            ${start_date && end_date ? 'AND earned_date BETWEEN ? AND ?' : ''}
            GROUP BY status
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Affiliate performance
        const [affiliatePerformance] = await pool.execute(`
            SELECT 
                u.user_id,
                u.full_name as affiliate_name,
                u.email,
                COUNT(c.commission_id) as commission_count,
                COALESCE(SUM(c.amount), 0) as total_earned,
                COALESCE(SUM(CASE WHEN c.status = 'paid' THEN c.amount ELSE 0 END), 0) as paid_amount,
                COALESCE(SUM(CASE WHEN c.status = 'pending' THEN c.amount ELSE 0 END), 0) as pending_amount,
                MAX(c.earned_date) as last_earning_date
            FROM users u
            JOIN commissions c ON u.user_id = c.affiliate_id
            WHERE u.user_type = 'affiliate'
            ${start_date && end_date ? 'AND c.earned_date BETWEEN ? AND ?' : ''}
            GROUP BY u.user_id
            ORDER BY total_earned DESC
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // All commissions with details
        const [allCommissions] = await pool.execute(`
            SELECT 
                c.*,
                u.full_name as affiliate_name,
                u.email as affiliate_email,
                i.invoice_number
            FROM commissions c
            JOIN users u ON c.affiliate_id = u.user_id
            LEFT JOIN invoices i ON c.invoice_id = i.invoice_id
            WHERE 1=1
            ${start_date && end_date ? 'AND c.earned_date BETWEEN ? AND ?' : ''}
            ORDER BY c.created_at DESC
        `, start_date && end_date ? [start_date, end_date] : []);
        
        // Total commissions
        const [totalCommissions] = await pool.execute(`
            SELECT 
                COALESCE(SUM(amount), 0) as total
            FROM commissions
            WHERE 1=1
            ${start_date && end_date ? 'AND earned_date BETWEEN ? AND ?' : ''}
        `, start_date && end_date ? [start_date, end_date] : []);
        
        res.json({
            success: true,
            data: {
                summary: commissionSummary,
                affiliate_performance: affiliatePerformance,
                all_commissions: allCommissions,
                total_commissions: totalCommissions[0].total,
                total_affiliates: affiliatePerformance.length
            }
        });
        
    } catch (error) {
        console.error('Commission report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 7. TIME-BASED REPORTS (Daily/Monthly/Yearly)
// ============================================
router.get('/time-based', async (req, res) => {
    try {
        const { period = 'monthly', year = new Date().getFullYear() } = req.query;
        
        let dateFormat = '%Y-%m';
        let groupBy = 'month';
        
        if (period === 'daily') {
            dateFormat = '%Y-%m-%d';
            groupBy = 'day';
        } else if (period === 'monthly') {
            dateFormat = '%Y-%m';
            groupBy = 'month';
        } else if (period === 'yearly') {
            dateFormat = '%Y';
            groupBy = 'year';
        }
        
        // Get income by period
        const [incomeByPeriod] = await pool.execute(`
            SELECT 
                DATE_FORMAT(payment_date, ?) as period,
                SUM(amount) as income,
                COUNT(*) as transaction_count
            FROM payments
            WHERE status = 'verified'
            AND YEAR(payment_date) = ?
            GROUP BY DATE_FORMAT(payment_date, ?)
            ORDER BY payment_date ASC
        `, [dateFormat, year, dateFormat]);
        
        // Get expenses by period (commissions paid)
        const [expensesByPeriod] = await pool.execute(`
            SELECT 
                DATE_FORMAT(paid_date, ?) as period,
                SUM(amount) as expenses,
                COUNT(*) as commission_count
            FROM commissions
            WHERE status = 'paid'
            AND YEAR(paid_date) = ?
            GROUP BY DATE_FORMAT(paid_date, ?)
            ORDER BY paid_date ASC
        `, [dateFormat, year, dateFormat]);
        
        // Combine data
        const periodData = [];
        const periods = incomeByPeriod.map(i => i.period);
        
        periods.forEach(period => {
            const income = incomeByPeriod.find(i => i.period === period);
            const expense = expensesByPeriod.find(e => e.period === period);
            periodData.push({
                period: period,
                income: income ? income.income : 0,
                expenses: expense ? expense.expenses : 0,
                profit: (income ? income.income : 0) - (expense ? expense.expenses : 0)
            });
        });
        
        res.json({
            success: true,
            data: {
                period: groupBy,
                year: year,
                data: periodData,
                total_income: periodData.reduce((sum, p) => sum + p.income, 0),
                total_expenses: periodData.reduce((sum, p) => sum + p.expenses, 0),
                total_profit: periodData.reduce((sum, p) => sum + p.profit, 0)
            }
        });
        
    } catch (error) {
        console.error('Time-based report error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 8. DASHBOARD SUMMARY (Quick Overview)
// ============================================
router.get('/dashboard-summary', async (req, res) => {
    try {
        // Get current month data
        const [currentMonth] = await pool.execute(`
            SELECT 
                COALESCE(SUM(amount), 0) as total
            FROM payments
            WHERE status = 'verified'
            AND MONTH(payment_date) = MONTH(CURDATE())
            AND YEAR(payment_date) = YEAR(CURDATE())
        `);
        
        // Get previous month data
        const [previousMonth] = await pool.execute(`
            SELECT 
                COALESCE(SUM(amount), 0) as total
            FROM payments
            WHERE status = 'verified'
            AND MONTH(payment_date) = MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
            AND YEAR(payment_date) = YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
        `);
        
        // Calculate growth percentage
        const growth = previousMonth[0].total > 0 
            ? ((currentMonth[0].total - previousMonth[0].total) / previousMonth[0].total) * 100 
            : 0;
        
        // Get counts
        const [counts] = await pool.execute(`
            SELECT 
                (SELECT COUNT(*) FROM invoices WHERE status = 'paid') as paid_invoices,
                (SELECT COUNT(*) FROM invoices WHERE status = 'pending') as pending_invoices,
                (SELECT COUNT(*) FROM payments WHERE status = 'pending') as pending_payments,
                (SELECT COUNT(*) FROM users WHERE user_type = 'customer') as total_customers,
                (SELECT COUNT(*) FROM users WHERE user_type = 'affiliate') as total_affiliates
        `);
        
        // Get recent transactions
        const [recentTransactions] = await pool.execute(`
            (SELECT 
                'payment' as type,
                p.payment_id as id,
                p.amount,
                p.status,
                p.payment_date as date,
                i.invoice_number as reference,
                u.full_name as customer_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.invoice_id
            JOIN users u ON p.user_id = u.user_id
            ORDER BY p.payment_date DESC
            LIMIT 5)
            UNION ALL
            (SELECT 
                'invoice' as type,
                i.invoice_id as id,
                i.total_amount as amount,
                i.status,
                i.created_at as date,
                i.invoice_number as reference,
                u.full_name as customer_name
            FROM invoices i
            JOIN users u ON i.user_id = u.user_id
            ORDER BY i.created_at DESC
            LIMIT 5)
            ORDER BY date DESC
            LIMIT 5
        `);
        
        res.json({
            success: true,
            data: {
                current_month_income: currentMonth[0].total,
                previous_month_income: previousMonth[0].total,
                growth_percentage: growth.toFixed(1),
                paid_invoices: counts[0].paid_invoices,
                pending_invoices: counts[0].pending_invoices,
                pending_payments: counts[0].pending_payments,
                total_customers: counts[0].total_customers,
                total_affiliates: counts[0].total_affiliates,
                recent_transactions: recentTransactions
            }
        });
        
    } catch (error) {
        console.error('Dashboard summary error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// 9. MONTHLY BREAKDOWN (For Charts)
// ============================================
router.get('/monthly-breakdown', async (req, res) => {
    try {
        const { year = new Date().getFullYear() } = req.query;
        
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthlyData = [];
        
        for (let i = 0; i < 12; i++) {
            const month = i + 1;
            
            const [income] = await pool.execute(`
                SELECT COALESCE(SUM(amount), 0) as total
                FROM payments
                WHERE status = 'verified'
                AND MONTH(payment_date) = ?
                AND YEAR(payment_date) = ?
            `, [month, year]);
            
            const [expenses] = await pool.execute(`
                SELECT COALESCE(SUM(amount), 0) as total
                FROM commissions
                WHERE status = 'paid'
                AND MONTH(paid_date) = ?
                AND YEAR(paid_date) = ?
            `, [month, year]);
            
            monthlyData.push({
                month: months[i],
                income: income[0].total,
                expenses: expenses[0].total,
                profit: income[0].total - expenses[0].total
            });
        }
        
        res.json({
            success: true,
            data: monthlyData
        });
        
    } catch (error) {
        console.error('Monthly breakdown error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;