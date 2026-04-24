// seed-reports-data.js - Add sample data for reports
const mysql = require('mysql2/promise');

const seed = async () => {
    const pool = await mysql.createPool({
        host: 'localhost',
        user: 'root',
        password: 'Rovi@2003',
        database: 'capwis_financial'
    });

    try {
        console.log('Seeding test data for reports...');

        // Check if we already have sample data
        const [existingPayments] = await pool.execute('SELECT COUNT(*) as count FROM payments');
        if (existingPayments[0].count > 0) {
            console.log('✅ Payment data already exists, skipping seed');
            pool.end();
            return;
        }

        // Add sample payments
        const paymentMethods = ['cash', 'card', 'bank_transfer'];
        const months = [];
        for (let i = 11; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            months.push(date);
        }

        for (let i = 0; i < 24; i++) {
            const month = months[Math.floor(i / 2)];
            const amount = 500 + Math.random() * 4500;
            const method = paymentMethods[Math.floor(Math.random() * paymentMethods.length)];
            
            await pool.execute(`
                INSERT INTO payments (payment_number, invoice_id, user_id, amount, payment_method, status, payment_date)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [
                `PAY-${String(i + 1).padStart(3, '0')}`,
                Math.floor(Math.random() * 3) + 1,
                2,
                amount.toFixed(2),
                method,
                Math.random() > 0.1 ? 'verified' : 'pending',
                month
            ]);
        }
        console.log('✅ Added 24 sample payments');

        // Add sample commissions
        const [existingCommissions] = await pool.execute('SELECT COUNT(*) as count FROM commissions');
        if (existingCommissions[0].count === 0) {
            for (let i = 0; i < 12; i++) {
                const amount = 1000 + Math.random() * 9000;
                const month = months[i];
                
                await pool.execute(`
                    INSERT INTO commissions (commission_number, affiliate_id, affiliate_name, amount, commission_rate, status, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `, [
                    `COM-${String(i + 1).padStart(3, '0')}`,
                    Math.floor(Math.random() * 5) + 1,
                    `Affiliate ${Math.floor(Math.random() * 5) + 1}`,
                    amount.toFixed(2),
                    (5 + Math.random() * 15).toFixed(2),
                    Math.random() > 0.3 ? 'paid' : 'pending',
                    month
                ]);
            }
            console.log('✅ Added 12 sample commissions');
        }

        console.log('\n✅ Data seeding completed!');
        pool.end();

    } catch (error) {
        console.error('❌ Seeding error:', error);
        pool.end();
        process.exit(1);
    }
};

seed();
