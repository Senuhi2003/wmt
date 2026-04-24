// src/pages/FinancialDashboard.jsx
import { useState, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
} from 'chart.js';
import { Bar, Line, Pie, Doughnut } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
    Filler
);

const API_BASE_URL = 'http://localhost:7777/api';

function FinancialDashboard() {
    const [loading, setLoading] = useState(true);
    const [dashboardData, setDashboardData] = useState({
        // 1️⃣ Main Summary
        totalRevenue: 0,
        pendingPayments: 0,
        totalTransactions: 0,
        netProfit: 0,
        totalInvoices: 0,
        commissionDue: 0,
        
        // 2️⃣ Charts Data
        monthlyIncome: [12500, 14200, 13800, 15600, 16800, 17200, 18500, 19200, 20100, 21500, 22800, 24500],
        monthlyExpenses: [8900, 9500, 10200, 10800, 11200, 11800, 12500, 13200, 13800, 14500, 15200, 15800],
        
        // 3️⃣ Recent Transactions
        recentTransactions: [],
        
        // 4️⃣ Customer Financial Overview
        topCustomers: [],
        outstandingCustomers: [],
        averagePaymentValue: 0,
        
        // 5️⃣ Invoice Summary
        totalInvoicesCount: 0,
        paidInvoices: 0,
        unpaidInvoices: 0,
        overdueInvoices: 0,
        
        // 6️⃣ Payment Summary
        cashPayments: 0,
        bankTransfers: 0,
        onlinePayments: 0,
        failedPayments: 0,
        
        // 7️⃣ Alerts
        alerts: []
    });

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            // Fetch invoices
            const invoicesRes = await fetch(`${API_BASE_URL}/invoices`);
            const invoicesData = await invoicesRes.json();
            const invoices = invoicesData.success ? invoicesData.data : [];
            
            // Fetch payments
            const paymentsRes = await fetch(`${API_BASE_URL}/payments`);
            const paymentsData = await paymentsRes.json();
            const payments = paymentsData.success ? paymentsData.data : [];
            
            // Fetch commissions
            const commissionsRes = await fetch(`${API_BASE_URL}/commissions`);
            const commissionsData = await commissionsRes.json();
            const commissions = commissionsData.success ? commissionsData.data : [];
            
            // Calculate Main Summary
            const totalRevenue = payments.filter(p => p.status === 'verified').reduce((sum, p) => sum + p.amount, 0);
            const pendingPayments = payments.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.amount, 0);
            const totalTransactions = payments.length;
            const commissionDue = commissions.filter(c => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0);
            const totalInvoicesCount = invoices.length;
            const paidInvoices = invoices.filter(i => i.status === 'paid').length;
            const unpaidInvoices = invoices.filter(i => i.status === 'pending').length;
            const overdueInvoices = invoices.filter(i => i.status === 'overdue').length;
            const netProfit = totalRevenue - commissionDue;
            
            // Calculate Payment Summary
            const cashPayments = payments.filter(p => p.payment_method === 'cash').reduce((sum, p) => sum + p.amount, 0);
            const bankTransfers = payments.filter(p => p.payment_method === 'bank_transfer' || p.payment_method === 'Bank Transfer').reduce((sum, p) => sum + p.amount, 0);
            const onlinePayments = payments.filter(p => p.payment_method === 'card' || p.payment_method === 'Card Payment' || p.payment_method === 'digital_wallet').reduce((sum, p) => sum + p.amount, 0);
            const failedPayments = payments.filter(p => p.status === 'failed' || p.status === 'rejected').length;
            
            // Calculate Customer Overview
            const customerPayments = {};
            payments.forEach(p => {
                const customerName = p.customer_name || 'Unknown';
                if (!customerPayments[customerName]) customerPayments[customerName] = 0;
                customerPayments[customerName] += p.amount;
            });
            
            const topCustomers = Object.entries(customerPayments)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([name, amount]) => ({ name, amount }));
            
            const outstandingCustomers = invoices
                .filter(i => i.status === 'pending')
                .map(i => ({ name: i.customer_name, amount: i.total_amount, invoice: i.invoice_number }));
            
            const averagePaymentValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
            
            // Recent Transactions
            const recentTransactions = [
                ...payments.slice(0, 3).map(p => ({
                    id: p.payment_id,
                    description: `Payment - ${p.invoice_number}`,
                    amount: p.amount,
                    type: 'income',
                    date: p.payment_date,
                    status: p.status
                })),
                ...invoices.slice(0, 2).map(i => ({
                    id: i.invoice_id,
                    description: `Invoice - ${i.invoice_number}`,
                    amount: i.total_amount,
                    type: i.status === 'paid' ? 'income' : 'pending',
                    date: i.invoice_date,
                    status: i.status
                }))
            ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
            
            // Alerts
            const alerts = [];
            if (overdueInvoices > 0) alerts.push({ type: 'warning', message: `${overdueInvoices} invoices are overdue!` });
            if (pendingPayments > 0) alerts.push({ type: 'info', message: `LKR ${pendingPayments.toLocaleString()} in pending payments` });
            if (commissionDue > 0) alerts.push({ type: 'warning', message: `LKR ${commissionDue.toLocaleString()} commission due to affiliates` });
            if (failedPayments > 0) alerts.push({ type: 'error', message: `${failedPayments} payments failed recently` });
            
            setDashboardData({
                totalRevenue,
                pendingPayments,
                totalTransactions,
                netProfit,
                totalInvoices: totalInvoicesCount,
                commissionDue,
                monthlyIncome: dashboardData.monthlyIncome,
                monthlyExpenses: dashboardData.monthlyExpenses,
                recentTransactions,
                topCustomers,
                outstandingCustomers: outstandingCustomers.slice(0, 5),
                averagePaymentValue,
                totalInvoicesCount,
                paidInvoices,
                unpaidInvoices,
                overdueInvoices,
                cashPayments,
                bankTransfers,
                onlinePayments,
                failedPayments,
                alerts
            });
            
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' }).format(amount || 0);
    };

    // Chart Configurations
    const monthlyIncomeChart = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [
            {
                label: 'Income',
                data: dashboardData.monthlyIncome,
                backgroundColor: 'rgba(16, 185, 129, 0.6)',
                borderColor: '#10b981',
                borderWidth: 1,
                borderRadius: 5,
            },
            {
                label: 'Expenses',
                data: dashboardData.monthlyExpenses,
                backgroundColor: 'rgba(239, 68, 68, 0.6)',
                borderColor: '#ef4444',
                borderWidth: 1,
                borderRadius: 5,
            },
        ],
    };

    const revenueGrowthChart = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [
            {
                label: 'Revenue Growth',
                data: dashboardData.monthlyIncome,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#10b981',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 4,
            },
        ],
    };

    const invoiceStatusData = {
        labels: ['Paid', 'Unpaid', 'Overdue'],
        datasets: [
            {
                data: [dashboardData.paidInvoices, dashboardData.unpaidInvoices, dashboardData.overdueInvoices],
                backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
                borderWidth: 0,
            },
        ],
    };

    const paymentMethodData = {
        labels: ['Cash', 'Bank Transfer', 'Online'],
        datasets: [
            {
                data: [dashboardData.cashPayments, dashboardData.bankTransfers, dashboardData.onlinePayments],
                backgroundColor: ['#10b981', '#3b82f6', '#8b5cf6'],
                borderWidth: 0,
            },
        ],
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 bg-gray-50 min-h-screen">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">Financial Dashboard</h1>
            <p className="text-gray-500 mb-6">Complete financial overview and analytics</p>

            {/* 🔔 7️⃣ Alerts / Notifications */}
            {dashboardData.alerts.length > 0 && (
                <div className="mb-6 space-y-2">
                    {dashboardData.alerts.map((alert, index) => (
                        <div key={index} className={`p-3 rounded-lg flex items-center gap-3 ${
                            alert.type === 'warning' ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                            alert.type === 'error' ? 'bg-red-100 text-red-800 border border-red-300' :
                            'bg-blue-100 text-blue-800 border border-blue-300'
                        }`}>
                            <span className="text-xl">
                                {alert.type === 'warning' ? '⚠️' : alert.type === 'error' ? '❌' : 'ℹ️'}
                            </span>
                            <span>{alert.message}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* 1️⃣ Main Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-green-100 text-sm">💰 Total Revenue</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(dashboardData.totalRevenue)}</p>
                    <p className="text-green-100 text-xs mt-2">from verified payments</p>
                </div>
                
                <div className="bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-yellow-100 text-sm">⏳ Pending Payments</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(dashboardData.pendingPayments)}</p>
                    <p className="text-yellow-100 text-xs mt-2">awaiting verification</p>
                </div>
                
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-blue-100 text-sm">💳 Total Transactions</p>
                    <p className="text-3xl font-bold mt-1">{dashboardData.totalTransactions}</p>
                    <p className="text-blue-100 text-xs mt-2">all time</p>
                </div>
                
                <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-purple-100 text-sm">📈 Net Profit</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(dashboardData.netProfit)}</p>
                    <p className="text-purple-100 text-xs mt-2">Revenue - Expenses</p>
                </div>
                
                <div className="bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-indigo-100 text-sm">🧾 Total Invoices</p>
                    <p className="text-3xl font-bold mt-1">{dashboardData.totalInvoicesCount}</p>
                    <p className="text-indigo-100 text-xs mt-2">{dashboardData.paidInvoices} paid | {dashboardData.unpaidInvoices} pending</p>
                </div>
                
                <div className="bg-gradient-to-r from-pink-500 to-pink-600 rounded-xl shadow-lg p-6 text-white">
                    <p className="text-pink-100 text-sm">💼 Commission Due</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(dashboardData.commissionDue)}</p>
                    <p className="text-pink-100 text-xs mt-2">to affiliates</p>
                </div>
            </div>

            {/* 2️⃣ Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">📊 Monthly Income vs Expenses</h3>
                    <Bar data={monthlyIncomeChart} options={{ responsive: true, maintainAspectRatio: true }} />
                </div>
                
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">📈 Revenue Growth Trend</h3>
                    <Line data={revenueGrowthChart} options={{ responsive: true, maintainAspectRatio: true }} />
                </div>
                
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">🥧 Invoice Status</h3>
                    <div className="flex justify-center">
                        <div className="w-64 h-64">
                            <Pie data={invoiceStatusData} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                    </div>
                    <div className="mt-4 flex justify-center gap-4">
                        <div className="flex items-center gap-2"><div className="w-3 h-3 bg-green-500 rounded-full"></div><span>Paid: {dashboardData.paidInvoices}</span></div>
                        <div className="flex items-center gap-2"><div className="w-3 h-3 bg-yellow-500 rounded-full"></div><span>Unpaid: {dashboardData.unpaidInvoices}</span></div>
                        <div className="flex items-center gap-2"><div className="w-3 h-3 bg-red-500 rounded-full"></div><span>Overdue: {dashboardData.overdueInvoices}</span></div>
                    </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">💳 Payment Methods</h3>
                    <div className="flex justify-center">
                        <div className="w-64 h-64">
                            <Doughnut data={paymentMethodData} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                    </div>
                    <div className="mt-4 space-y-1">
                        <div className="flex justify-between"><span>💵 Cash:</span><span className="font-semibold">{formatCurrency(dashboardData.cashPayments)}</span></div>
                        <div className="flex justify-between"><span>🏦 Bank Transfer:</span><span className="font-semibold">{formatCurrency(dashboardData.bankTransfers)}</span></div>
                        <div className="flex justify-between"><span>💻 Online:</span><span className="font-semibold">{formatCurrency(dashboardData.onlinePayments)}</span></div>
                        <div className="flex justify-between text-red-600"><span>❌ Failed Payments:</span><span>{dashboardData.failedPayments}</span></div>
                    </div>
                </div>
            </div>

            {/* 3️⃣ Recent Transactions */}
            <div className="bg-white rounded-xl shadow-md overflow-hidden mb-6">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h3 className="text-lg font-semibold">📄 Recent Transactions</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Description</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Date</th>
                                <th className="px-6 py-3 text-right text-sm font-medium text-gray-500">Amount</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-500">Type</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-500">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dashboardData.recentTransactions.map((transaction) => (
                                <tr key={transaction.id} className="border-b hover:bg-gray-50">
                                    <td className="px-6 py-3">{transaction.description}</td>
                                    <td className="px-6 py-3">{new Date(transaction.date).toLocaleDateString()}</td>
                                    <td className={`px-6 py-3 text-right font-semibold ${transaction.type === 'income' ? 'text-green-600' : 'text-yellow-600'}`}>
                                        {formatCurrency(transaction.amount)}
                                    </td>
                                    <td className="px-6 py-3 text-center">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                                            transaction.type === 'income' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                            {transaction.type === 'income' ? 'INCOME' : 'PENDING'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3 text-center">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                                            transaction.status === 'verified' || transaction.status === 'paid' ? 'bg-green-100 text-green-700' :
                                            transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-700'
                                        }`}>
                                            {transaction.status?.toUpperCase() || 'PENDING'}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 4️⃣ Customer Financial Overview & 5️⃣ Invoice Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Customer Financial Overview */}
                <div className="bg-white rounded-xl shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200">
                        <h3 className="text-lg font-semibold">👥 Customer Financial Overview</h3>
                    </div>
                    <div className="p-6">
                        <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                            <div className="flex justify-between">
                                <span className="text-gray-600">Average Payment Value:</span>
                                <span className="font-bold text-blue-600">{formatCurrency(dashboardData.averagePaymentValue)}</span>
                            </div>
                        </div>
                        
                        <h4 className="font-semibold mb-2">🏆 Top Paying Customers</h4>
                        {dashboardData.topCustomers.map((customer, idx) => (
                            <div key={idx} className="flex justify-between py-2 border-b">
                                <span>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '📌'} {customer.name}</span>
                                <span className="font-semibold text-green-600">{formatCurrency(customer.amount)}</span>
                            </div>
                        ))}
                        
                        <h4 className="font-semibold mt-4 mb-2">⚠️ Outstanding Customers</h4>
                        {dashboardData.outstandingCustomers.map((customer, idx) => (
                            <div key={idx} className="flex justify-between py-2 border-b">
                                <span>{customer.name}</span>
                                <span className="font-semibold text-yellow-600">{formatCurrency(customer.amount)}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Invoice Summary */}
                <div className="bg-white rounded-xl shadow-md overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200">
                        <h3 className="text-lg font-semibold">🧾 Invoice Summary</h3>
                    </div>
                    <div className="p-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-green-50 rounded-lg p-4 text-center">
                                <p className="text-gray-500 text-sm">Total Invoices</p>
                                <p className="text-2xl font-bold text-green-600">{dashboardData.totalInvoicesCount}</p>
                            </div>
                            <div className="bg-blue-50 rounded-lg p-4 text-center">
                                <p className="text-gray-500 text-sm">Paid Invoices</p>
                                <p className="text-2xl font-bold text-blue-600">{dashboardData.paidInvoices}</p>
                            </div>
                            <div className="bg-yellow-50 rounded-lg p-4 text-center">
                                <p className="text-gray-500 text-sm">Unpaid Invoices</p>
                                <p className="text-2xl font-bold text-yellow-600">{dashboardData.unpaidInvoices}</p>
                            </div>
                            <div className="bg-red-50 rounded-lg p-4 text-center">
                                <p className="text-gray-500 text-sm">Overdue Invoices</p>
                                <p className="text-2xl font-bold text-red-600">{dashboardData.overdueInvoices}</p>
                            </div>
                        </div>
                        <div className="mt-4 pt-4 border-t">
                            <div className="flex justify-between">
                                <span>Success Rate:</span>
                                <span className="font-semibold">
                                    {dashboardData.totalInvoicesCount > 0 
                                        ? Math.round((dashboardData.paidInvoices / dashboardData.totalInvoicesCount) * 100) 
                                        : 0}%
                                </span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                <div 
                                    className="bg-green-500 rounded-full h-2" 
                                    style={{ width: `${dashboardData.totalInvoicesCount > 0 ? (dashboardData.paidInvoices / dashboardData.totalInvoicesCount) * 100 : 0}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 6️⃣ Payment Summary */}
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h3 className="text-lg font-semibold">💳 Payment Summary</h3>
                </div>
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-green-50 rounded-lg p-4 text-center">
                            <p className="text-gray-500 text-sm">💵 Cash Payments</p>
                            <p className="text-xl font-bold text-green-600">{formatCurrency(dashboardData.cashPayments)}</p>
                        </div>
                        <div className="bg-blue-50 rounded-lg p-4 text-center">
                            <p className="text-gray-500 text-sm">🏦 Bank Transfers</p>
                            <p className="text-xl font-bold text-blue-600">{formatCurrency(dashboardData.bankTransfers)}</p>
                        </div>
                        <div className="bg-purple-50 rounded-lg p-4 text-center">
                            <p className="text-gray-500 text-sm">💻 Online Payments</p>
                            <p className="text-xl font-bold text-purple-600">{formatCurrency(dashboardData.onlinePayments)}</p>
                        </div>
                        <div className="bg-red-50 rounded-lg p-4 text-center">
                            <p className="text-gray-500 text-sm">❌ Failed Payments</p>
                            <p className="text-xl font-bold text-red-600">{dashboardData.failedPayments}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default FinancialDashboard;