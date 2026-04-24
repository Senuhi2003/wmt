const mysql = require('mysql2/promise');
require('dotenv').config();

const fixPaymentsComplete = async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        console.log('Running complete payments table fix...');
        
        // Drop and recreate payments table with correct schema
        await connection.execute('DROP TABLE IF EXISTS payments');
        
        console.log('Creating payments table...');
        await connection.execute(`
            CREATE TABLE payments (
                payment_id INT PRIMARY KEY AUTO_INCREMENT,
                payment_number VARCHAR(50) UNIQUE NOT NULL,
                invoice_id INT NOT NULL,
                user_id INT NOT NULL,
                amount DECIMAL(10, 2) NOT NULL,
                payment_method VARCHAR(50) DEFAULT 'cash',
                status VARCHAR(20) DEFAULT 'pending',
                reference_number VARCHAR(100),
                notes TEXT,
                payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                verified_by INT,
                verified_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
                FOREIGN KEY (user_id) REFERENCES users(user_id)
            )
        `);
        
        console.log('✅ Payments table recreated successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        process.exit(1);
    } finally {
        await connection.end();
    }
};

fixPaymentsComplete();