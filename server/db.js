const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

// Create connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Rovi@2003',
    database: process.env.DB_NAME || 'capwis_financial',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

// Test database connection
const testConnection = async () => {
    try {
        const connection = await pool.getConnection();
        console.log('✅ MySQL Database connected successfully');
        connection.release();
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        console.log('Please make sure MySQL is running and database exists');
        return false;
    }
};

// Initialize database tables
const initDatabase = async () => {
    try {
        const connection = await pool.getConnection();
        
        // Create users table if not exists
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS users (
                user_id INT PRIMARY KEY AUTO_INCREMENT,
                username VARCHAR(50) NOT NULL UNIQUE,
                email VARCHAR(100) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                user_type ENUM('admin', 'customer', 'supplier', 'workshop', 'affiliate') NOT NULL,
                full_name VARCHAR(100) NOT NULL,
                phone VARCHAR(20),
                address TEXT,
                is_active BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        
        // Create invoices table
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS invoices (
                invoice_id INT PRIMARY KEY AUTO_INCREMENT,
                invoice_number VARCHAR(50) UNIQUE NOT NULL,
                user_id INT NOT NULL,
                user_type ENUM('customer', 'supplier', 'workshop') NOT NULL,
                created_by INT,
                invoice_date DATE NOT NULL,
                due_date DATE NOT NULL,
                subtotal DECIMAL(12,2) DEFAULT 0.00,
                tax_rate DECIMAL(5,2) DEFAULT 0.00,
                tax_amount DECIMAL(12,2) DEFAULT 0.00,
                discount_amount DECIMAL(12,2) DEFAULT 0.00,
                total_amount DECIMAL(12,2) NOT NULL,
                amount_paid DECIMAL(12,2) DEFAULT 0.00,
                status ENUM('draft', 'sent', 'paid', 'overdue', 'cancelled') DEFAULT 'draft',
                payment_status ENUM('unpaid', 'partial', 'paid') DEFAULT 'unpaid',
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                deleted_at TIMESTAMP NULL,
                FOREIGN KEY (user_id) REFERENCES users(user_id),
                FOREIGN KEY (created_by) REFERENCES users(user_id)
            )
        `);
        
        // Create invoice_items table
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS invoice_items (
                item_id INT PRIMARY KEY AUTO_INCREMENT,
                invoice_id INT NOT NULL,
                description VARCHAR(255) NOT NULL,
                quantity INT NOT NULL DEFAULT 1,
                unit_price DECIMAL(12,2) NOT NULL,
                total_price DECIMAL(12,2) NOT NULL,
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE CASCADE
            )
        `);
        
        // Create payments table
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS payments (
                payment_id INT PRIMARY KEY AUTO_INCREMENT,
                payment_number VARCHAR(50) UNIQUE NOT NULL,
                invoice_id INT NOT NULL,
                user_id INT NOT NULL,
                amount DECIMAL(12,2) NOT NULL,
                payment_method ENUM('cash', 'bank_transfer', 'credit_card', 'digital_wallet') NOT NULL,
                status ENUM('pending', 'verified', 'rejected', 'refunded') DEFAULT 'pending',
                reference_number VARCHAR(100),
                verified_by INT,
                verified_at DATETIME,
                notes TEXT,
                payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
                FOREIGN KEY (user_id) REFERENCES users(user_id),
                FOREIGN KEY (verified_by) REFERENCES users(user_id)
            )
        `);
        
        // Create commissions table
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS commissions (
                commission_id INT PRIMARY KEY AUTO_INCREMENT,
                commission_number VARCHAR(50) UNIQUE NOT NULL,
                affiliate_id INT NOT NULL,
                invoice_id INT,
                amount DECIMAL(12,2) NOT NULL,
                rate DECIMAL(5,2) NOT NULL,
                level INT DEFAULT 1,
                status ENUM('pending', 'approved', 'paid', 'cancelled') DEFAULT 'pending',
                earned_date DATE NOT NULL,
                paid_date DATE,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (affiliate_id) REFERENCES users(user_id),
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id)
            )
        `);
        
        // Create sample admin user if not exists
        const [users] = await connection.execute(`SELECT * FROM users WHERE user_type = 'admin' LIMIT 1`);
        if (users.length === 0) {
            const bcrypt = require('bcryptjs');
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await connection.execute(
                `INSERT INTO users (username, email, password_hash, user_type, full_name, phone) 
                 VALUES (?, ?, ?, ?, ?, ?)`,
                ['admin', 'admin@capwis.com', hashedPassword, 'admin', 'System Admin', '0771234567']
            );
            console.log('✅ Default admin user created (username: admin, password: admin123)');
        }
        
        connection.release();
        console.log('✅ Database tables initialized');
    } catch (error) {
        console.error('❌ Database initialization error:', error.message);
    }
};

// Initialize database on startup
testConnection();
initDatabase();

module.exports = pool;