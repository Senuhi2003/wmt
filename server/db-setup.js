// db-setup.js - Initialize database tables
const mysql = require('mysql2/promise');

const setup = async () => {
    const pool = await mysql.createPool({
        host: 'localhost',
        user: 'root',
        password: 'Rovi@2003',
        database: 'capwis_financial'
    });

    try {
        console.log('Setting up database tables...');

        // Create reports table
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS reports (
                report_id INT AUTO_INCREMENT PRIMARY KEY,
                report_type VARCHAR(50) NOT NULL,
                report_name VARCHAR(255) NOT NULL,
                generated_by INT,
                period_start DATE,
                period_end DATE,
                data JSON,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                KEY idx_report_type (report_type),
                KEY idx_created_at (created_at)
            )
        `);
        console.log('✅ Reports table created/verified');

        // Create payments table if not exists (ensure correct structure)
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS payments (
                payment_id INT AUTO_INCREMENT PRIMARY KEY,
                payment_number VARCHAR(50) UNIQUE,
                invoice_id INT,
                user_id INT,
                amount DECIMAL(12, 2) NOT NULL,
                payment_method ENUM('cash', 'card', 'bank_transfer') DEFAULT 'cash',
                status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
                reference_number VARCHAR(255),
                payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                verified_at TIMESTAMP NULL,
                verified_by INT,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
                FOREIGN KEY (user_id) REFERENCES users(user_id),
                KEY idx_payment_number (payment_number),
                KEY idx_invoice_id (invoice_id),
                KEY idx_payment_date (payment_date),
                KEY idx_status (status)
            )
        `);
        console.log('✅ Payments table created/verified');

        // Create invoices table structure
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS invoices (
                invoice_id INT AUTO_INCREMENT PRIMARY KEY,
                invoice_number VARCHAR(50) UNIQUE NOT NULL,
                user_id INT NOT NULL,
                user_type ENUM('customer','supplier','workshop') NOT NULL,
                created_by INT,
                invoice_date DATE NOT NULL,
                due_date DATE NOT NULL,
                subtotal DECIMAL(12, 2) DEFAULT 0.00,
                tax_rate DECIMAL(5, 2) DEFAULT 0.00,
                tax_amount DECIMAL(12, 2) DEFAULT 0.00,
                discount_amount DECIMAL(12, 2) DEFAULT 0.00,
                total_amount DECIMAL(12, 2) NOT NULL,
                amount_paid DECIMAL(12, 2) DEFAULT 0.00,
                status ENUM('draft','sent','paid','overdue','cancelled') DEFAULT 'draft',
                payment_status ENUM('unpaid','partial','paid') DEFAULT 'unpaid',
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                deleted_at TIMESTAMP NULL,
                FOREIGN KEY (user_id) REFERENCES users(user_id),
                FOREIGN KEY (created_by) REFERENCES users(user_id),
                KEY idx_invoice_number (invoice_number),
                KEY idx_user_id (user_id),
                KEY idx_status (status),
                KEY idx_payment_status (payment_status),
                KEY idx_invoice_date (invoice_date),
                KEY idx_due_date (due_date)
            )
        `);
        console.log('✅ Invoices table created/verified');

        // Create users table structure
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS users (
                user_id INT AUTO_INCREMENT PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                phone VARCHAR(20),
                user_type ENUM('admin','customer','supplier','workshop','affiliate') DEFAULT 'customer',
                status ENUM('active','inactive','blocked') DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                deleted_at TIMESTAMP NULL,
                KEY idx_email (email),
                KEY idx_user_type (user_type),
                KEY idx_status (status)
            )
        `);
        console.log('✅ Users table created/verified');

        // Create commissions table structure
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS commissions (
                commission_id INT AUTO_INCREMENT PRIMARY KEY,
                commission_number VARCHAR(50) UNIQUE,
                affiliate_id INT,
                affiliate_name VARCHAR(255),
                order_id INT,
                invoice_id INT,
                amount DECIMAL(12, 2) NOT NULL,
                commission_rate DECIMAL(5, 2),
                status ENUM('pending','approved','paid','rejected') DEFAULT 'pending',
                paid_date TIMESTAMP NULL,
                payment_reference VARCHAR(255),
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                KEY idx_affiliate_id (affiliate_id),
                KEY idx_status (status),
                KEY idx_created_at (created_at)
            )
        `);
        console.log('✅ Commissions table created/verified');

        // Create invoice_items table if not exists
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS invoice_items (
                item_id INT AUTO_INCREMENT PRIMARY KEY,
                invoice_id INT NOT NULL,
                description VARCHAR(255),
                quantity DECIMAL(10, 2),
                unit_price DECIMAL(12, 2),
                amount DECIMAL(12, 2),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
                KEY idx_invoice_id (invoice_id)
            )
        `);
        console.log('✅ Invoice items table created/verified');

        // Create transactions table for audit trail
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS transactions (
                transaction_id INT AUTO_INCREMENT PRIMARY KEY,
                type VARCHAR(50) NOT NULL,
                entity_type VARCHAR(50),
                entity_id INT,
                amount DECIMAL(12, 2),
                description TEXT,
                user_id INT,
                status VARCHAR(50),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                KEY idx_entity_type (entity_type),
                KEY idx_created_at (created_at)
            )
        `);
        console.log('✅ Transactions table created/verified');

        console.log('\n✅ Database setup completed successfully!');
        pool.end();

    } catch (error) {
        console.error('❌ Database setup error:', error);
        pool.end();
        process.exit(1);
    }
};

setup();
