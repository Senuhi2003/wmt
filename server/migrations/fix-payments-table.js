const mysql = require('mysql2/promise');
require('dotenv').config();

const fixPaymentsTable = async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        console.log('Running migration: Fixing payments table...');
        
        // Fix payment_method column size
        await connection.execute(
            `ALTER TABLE payments MODIFY COLUMN payment_method VARCHAR(50)`
        );
        
        // Fix status column size
        await connection.execute(
            `ALTER TABLE payments MODIFY COLUMN status VARCHAR(20) DEFAULT 'pending'`
        );
        
        console.log('✅ Payments table migration completed!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        process.exit(1);
    } finally {
        await connection.end();
    }
};

fixPaymentsTable();