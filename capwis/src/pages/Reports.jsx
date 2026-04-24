// src/pages/Reports.jsx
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
import { Bar, Pie, Line, Doughnut } from 'react-chartjs-2';

// Register ChartJS components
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

function Reports() {
    const [loading, setLoading] = useState(true);
    const [reportType, setReportType] = useState('revenue');
    const [timeRange, setTimeRange] = useState('monthly');
    const [dateRange, setDateRange] = useState('last30days');
    const [allInvoices, setAllInvoices] = useState([]);
    const [allPayments, setAllPayments] = useState([]);
    const [allCommissions, setAllCommissions] = useState([]);
    const [allUsers, setAllUsers] = useState([]);

    // Fetch all data from backend
    useEffect(() => {
        fetchAllData();
    }, []);

    const fetchAllData = async () => {
        setLoading(true);
        try {
            // Fetch invoices
            const invoicesRes = await fetch(`${API_BASE_URL}/invoices`);
            const invoicesData = await invoicesRes.json();
            setAllInvoices(invoicesData.success ? invoicesData.data : []);

            // Fetch payments
            const paymentsRes = await fetch(`${API_BASE_URL}/payments`);
            const paymentsData = await paymentsRes.json();
            setAllPayments(paymentsData.success ? paymentsData.data : []);

            // Fetch commissions
            const commissionsRes = await fetch(`${API_BASE_URL}/commissions`);
            const commissionsData = await commissionsRes.json();
            setAllCommissions(commissionsData.success ? commissionsData.data : []);

            // Fetch users
            // Note: You may need a users endpoint
            // setAllUsers(usersData.data);

        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    // Generate report data based on selections
    const generateReportData = () => {
        const now = new Date();
        let filteredInvoices = [...allInvoices];
        let filteredPayments = [...allPayments];
        
        // Filter by date range
        if (dateRange === 'last30days') {
            const startDate = new Date(now.setDate(now.getDate() - 30));
            filteredInvoices = filteredInvoices.filter(inv => new Date(inv.invoice_date) >= startDate);
            filteredPayments = filteredPayments.filter(pay => new Date(pay.payment_date) >= startDate);
        } else if (dateRange === 'last90days') {
            const startDate = new Date(now.setDate(now.getDate() - 90));
            filteredInvoices = filteredInvoices.filter(inv => new Date(inv.invoice_date) >= startDate);
            filteredPayments = filteredPayments.filter(pay => new Date(pay.payment_date) >= startDate);
        }

        // Calculate revenue data
        const paidInvoices = filteredInvoices.filter(inv => inv.status === 'paid');
        const totalRevenue = paidInvoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
        const pendingInvoices = filteredInvoices.filter(inv => inv.status === 'pending');
        const pendingAmount = pendingInvoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
        
        // Calculate payment methods breakdown
        const cashPayments = filteredPayments.filter(p => p.payment_method === 'cash').reduce((sum, p) => sum + p.amount, 0);
        const cardPayments = filteredPayments.filter(p => p.payment_method === 'card' || p.payment_method === 'Card Payment').reduce((sum, p) => sum + p.amount, 0);
        const bankPayments = filteredPayments.filter(p => p.payment_method === 'bank_transfer' || p.payment_method === 'Bank Transfer').reduce((sum, p) => sum + p.amount, 0);
        
        // Calculate monthly data for charts
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthlyIncome = new Array(12).fill(0);
        const monthlyExpenses = new Array(12).fill(0);
        
        filteredPayments.forEach(payment => {
            if (payment.status === 'verified') {
                const month = new Date(payment.payment_date).getMonth();
                monthlyIncome[month] += payment.amount;
            }
        });
        
        // Customer payment data
        const customerPayments = {};
        filteredPayments.forEach(payment => {
            const customerName = payment.customer_name || 'Unknown';
            if (!customerPayments[customerName]) {
                customerPayments[customerName] = 0;
            }
            customerPayments[customerName] += payment.amount;
        });
        
        const topCustomers = Object.entries(customerPayments)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, amount]) => ({ name, amount }));
        
        // Commission data
        const totalCommissions = allCommissions.reduce((sum, c) => sum + c.amount, 0);
        const pendingCommissions = allCommissions.filter(c => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0);
        const paidCommissions = allCommissions.filter(c => c.status === 'paid').reduce((sum, c) => sum + c.amount, 0);
        
        // Affiliate performance
        const affiliatePerformance = {};
        allCommissions.forEach(comm => {
            const affiliate = comm.affiliate_name || `Affiliate ${comm.affiliate_id}`;
            if (!affiliatePerformance[affiliate]) {
                affiliatePerformance[affiliate] = 0;
            }
            affiliatePerformance[affiliate] += comm.amount;
        });
        
        const topAffiliates = Object.entries(affiliatePerformance)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, amount]) => ({ name, amount }));

        return {
            revenue: {
                totalRevenue,
                pendingAmount,
                paidInvoicesCount: paidInvoices.length,
                pendingInvoicesCount: pendingInvoices.length,
                totalInvoices: filteredInvoices.length,
                monthlyIncome,
                months
            },
            payments: {
                cashPayments,
                cardPayments,
                bankPayments,
                totalPayments: filteredPayments.length,
                successfulPayments: filteredPayments.filter(p => p.status === 'verified').length,
                failedPayments: filteredPayments.filter(p => p.status === 'rejected').length,
                paymentMethods: {
                    cash: cashPayments,
                    card: cardPayments,
                    bank: bankPayments
                }
            },
            customers: {
                topCustomers,
                totalCustomers: new Set(filteredPayments.map(p => p.customer_name)).size,
                activeCustomers: new Set(filteredInvoices.map(i => i.customer_name)).size
            },
            commissions: {
                totalCommissions,
                pendingCommissions,
                paidCommissions,
                topAffiliates,
                totalAffiliates: new Set(allCommissions.map(c => c.affiliate_id)).size
            }
        };
    };

    const reportData = generateReportData();

    // Chart configurations
    const monthlyIncomeChart = {
        labels: reportData.revenue.months,
        datasets: [
            {
                label: 'Monthly Income (LKR)',
                data: reportData.revenue.monthlyIncome,
                backgroundColor: 'rgba(54, 162, 235, 0.6)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1,
                borderRadius: 5,
            },
        ],
    };

    const paymentMethodChart = {
        labels: ['Cash', 'Card', 'Bank Transfer'],
        datasets: [
            {
                data: [
                    reportData.payments.cashPayments,
                    reportData.payments.cardPayments,
                    reportData.payments.bankPayments
                ],
                backgroundColor: ['#10b981', '#3b82f6', '#f59e0b'],
                borderWidth: 0,
            },
        ],
    };

    const paymentStatusChart = {
        labels: ['Successful Payments', 'Failed Payments', 'Pending'],
        datasets: [
            {
                data: [
                    reportData.payments.successfulPayments,
                    reportData.payments.failedPayments,
                    reportData.payments.totalPayments - reportData.payments.successfulPayments - reportData.payments.failedPayments
                ],
                backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
                borderWidth: 0,
            },
        ],
    };

    const revenueGrowthChart = {
        labels: reportData.revenue.months,
        datasets: [
            {
                label: 'Revenue Growth',
                data: reportData.revenue.monthlyIncome,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#10b981',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
            },
        ],
    };

    const invoiceStatusChart = {
        labels: ['Paid', 'Pending', 'Overdue'],
        datasets: [
            {
                data: [
                    reportData.revenue.paidInvoicesCount,
                    reportData.revenue.pendingInvoicesCount,
                    reportData.revenue.totalInvoices - reportData.revenue.paidInvoicesCount - reportData.revenue.pendingInvoicesCount
                ],
                backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
                borderWidth: 0,
            },
        ],
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' }).format(amount);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading reports...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 bg-gray-50 min-h-screen">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-800">Financial Reports</h1>
                <p className="text-gray-500">Complete financial analytics and insights</p>
            </div>

            {/* Report Controls */}
            <div className="bg-white rounded-xl shadow-md p-6 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Report Type
                        </label>
                        <select
                            value={reportType}
                            onChange={(e) => setReportType(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="revenue">💰 Revenue Report</option>
                            <option value="pending">⏳ Pending Payments Report</option>
                            <option value="invoice">🧾 Invoice Report</option>
                            <option value="payment">💳 Payment Report</option>
                            <option value="customer">👥 Customer Report</option>
                            <option value="commission">📊 Commission Report</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Time Range
                        </label>
                        <select
                            value={timeRange}
                            onChange={(e) => setTimeRange(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="monthly">📆 Monthly Report</option>
                            <option value="quarterly">📅 Quarterly Report</option>
                            <option value="yearly">📊 Yearly Report</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Date Range
                        </label>
                        <select
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="last30days">Last 30 Days</option>
                            <option value="last90days">Last 90 Days</option>
                            <option value="thisyear">This Year</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Revenue Report */}
            {reportType === 'revenue' && (
                <div className="space-y-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-green-500">
                            <p className="text-gray-500 text-sm">Total Income</p>
                            <p className="text-2xl font-bold text-green-600">{formatCurrency(reportData.revenue.totalRevenue)}</p>
                            <p className="text-xs text-gray-400">From paid invoices</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-yellow-500">
                            <p className="text-gray-500 text-sm">Pending Amount</p>
                            <p className="text-2xl font-bold text-yellow-600">{formatCurrency(reportData.revenue.pendingAmount)}</p>
                            <p className="text-xs text-gray-400">Awaiting payment</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-blue-500">
                            <p className="text-gray-500 text-sm">Paid Invoices</p>
                            <p className="text-2xl font-bold text-blue-600">{reportData.revenue.paidInvoicesCount}</p>
                            <p className="text-xs text-gray-400">Successfully completed</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-purple-500">
                            <p className="text-gray-500 text-sm">Total Invoices</p>
                            <p className="text-2xl font-bold text-purple-600">{reportData.revenue.totalInvoices}</p>
                            <p className="text-xs text-gray-400">All time</p>
                        </div>
                    </div>

                    {/* Charts */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">📊 Monthly Income - Bar Chart</h3>
                            <Bar data={monthlyIncomeChart} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">📈 Revenue Growth - Line Chart</h3>
                            <Line data={revenueGrowthChart} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                    </div>

                    {/* Monthly Breakdown Table */}
                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">Monthly Revenue Breakdown</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left">Month</th>
                                        <th className="px-6 py-3 text-right">Income (LKR)</th>
                                        <th className="px-6 py-3 text-center">Trend</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reportData.revenue.months.map((month, idx) => (
                                        <tr key={idx} className="border-b hover:bg-gray-50">
                                            <td className="px-6 py-3 font-medium">{month}</td>
                                            <td className="px-6 py-3 text-right text-green-600">
                                                {formatCurrency(reportData.revenue.monthlyIncome[idx])}
                                            </td>
                                            <td className="px-6 py-3 text-center">
                                                {reportData.revenue.monthlyIncome[idx] > 0 ? (
                                                    <span className="text-green-600">↑</span>
                                                ) : (
                                                    <span className="text-gray-400">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Pending Payments Report */}
            {reportType === 'pending' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-yellow-500">
                            <p className="text-gray-500 text-sm">Pending Invoices</p>
                            <p className="text-2xl font-bold text-yellow-600">{reportData.revenue.pendingInvoicesCount}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-orange-500">
                            <p className="text-gray-500 text-sm">Pending Amount</p>
                            <p className="text-2xl font-bold text-orange-600">{formatCurrency(reportData.revenue.pendingAmount)}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-red-500">
                            <p className="text-gray-500 text-sm">Overdue Invoices</p>
                            <p className="text-2xl font-bold text-red-600">
                                {reportData.revenue.totalInvoices - reportData.revenue.paidInvoicesCount - reportData.revenue.pendingInvoicesCount}
                            </p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">Customers with Pending Payments</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left">Customer</th>
                                        <th className="px-6 py-3 text-left">Invoice ID</th>
                                        <th className="px-6 py-3 text-right">Amount</th>
                                        <th className="px-6 py-3 text-left">Due Date</th>
                                        <th className="px-6 py-3 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allInvoices.filter(inv => inv.status === 'pending').map((inv, idx) => (
                                        <tr key={idx} className="border-b hover:bg-gray-50">
                                            <td className="px-6 py-3">{inv.customer_name || 'Unknown'}</td>
                                            <td className="px-6 py-3">{inv.invoice_number}</td>
                                            <td className="px-6 py-3 text-right text-yellow-600">{formatCurrency(inv.total_amount)}</td>
                                            <td className="px-6 py-3">{inv.due_date}</td>
                                            <td className="px-6 py-3 text-center">
                                                <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs">PENDING</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Invoice Report */}
            {reportType === 'invoice' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Total Invoices</p>
                            <p className="text-2xl font-bold text-blue-600">{reportData.revenue.totalInvoices}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Paid</p>
                            <p className="text-2xl font-bold text-green-600">{reportData.revenue.paidInvoicesCount}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Pending</p>
                            <p className="text-2xl font-bold text-yellow-600">{reportData.revenue.pendingInvoicesCount}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Overdue</p>
                            <p className="text-2xl font-bold text-red-600">
                                {reportData.revenue.totalInvoices - reportData.revenue.paidInvoicesCount - reportData.revenue.pendingInvoicesCount}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">Invoice Status Distribution</h3>
                            <Doughnut data={invoiceStatusChart} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">Payment Status</h3>
                            <Pie data={paymentStatusChart} options={{ responsive: true, maintainAspectRatio: true }} />
                        </div>
                    </div>
                </div>
            )}

            {/* Payment Report */}
            {reportType === 'payment' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-green-500">
                            <p className="text-gray-500 text-sm">Successful Payments</p>
                            <p className="text-2xl font-bold text-green-600">{reportData.payments.successfulPayments}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-red-500">
                            <p className="text-gray-500 text-sm">Failed Payments</p>
                            <p className="text-2xl font-bold text-red-600">{reportData.payments.failedPayments}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-blue-500">
                            <p className="text-gray-500 text-sm">Total Transactions</p>
                            <p className="text-2xl font-bold text-blue-600">{reportData.payments.totalPayments}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">Payment Methods Breakdown</h3>
                            <Pie data={paymentMethodChart} options={{ responsive: true, maintainAspectRatio: true }} />
                            <div className="mt-4 space-y-2">
                                <div className="flex justify-between">
                                    <span>💵 Cash:</span>
                                    <span className="font-semibold">{formatCurrency(reportData.payments.cashPayments)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>💳 Card:</span>
                                    <span className="font-semibold">{formatCurrency(reportData.payments.cardPayments)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>🏦 Bank Transfer:</span>
                                    <span className="font-semibold">{formatCurrency(reportData.payments.bankPayments)}</span>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-6">
                            <h3 className="text-lg font-semibold mb-4">Payment Status</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span>✅ Verified:</span>
                                    <div className="flex-1 mx-4 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div className="h-full bg-green-500 rounded-full" style={{ width: `${(reportData.payments.successfulPayments / reportData.payments.totalPayments) * 100}%` }}></div>
                                    </div>
                                    <span className="font-semibold">{Math.round((reportData.payments.successfulPayments / reportData.payments.totalPayments) * 100)}%</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span>⏳ Pending:</span>
                                    <div className="flex-1 mx-4 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div className="h-full bg-yellow-500 rounded-full" style={{ width: `${((reportData.payments.totalPayments - reportData.payments.successfulPayments - reportData.payments.failedPayments) / reportData.payments.totalPayments) * 100}%` }}></div>
                                    </div>
                                    <span className="font-semibold">{Math.round(((reportData.payments.totalPayments - reportData.payments.successfulPayments - reportData.payments.failedPayments) / reportData.payments.totalPayments) * 100)}%</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span>❌ Failed:</span>
                                    <div className="flex-1 mx-4 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div className="h-full bg-red-500 rounded-full" style={{ width: `${(reportData.payments.failedPayments / reportData.payments.totalPayments) * 100}%` }}></div>
                                    </div>
                                    <span className="font-semibold">{Math.round((reportData.payments.failedPayments / reportData.payments.totalPayments) * 100)}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Customer Report */}
            {reportType === 'customer' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Total Customers</p>
                            <p className="text-2xl font-bold text-blue-600">{reportData.customers.totalCustomers}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Active Customers</p>
                            <p className="text-2xl font-bold text-green-600">{reportData.customers.activeCustomers}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5">
                            <p className="text-gray-500 text-sm">Avg. Customer Value</p>
                            <p className="text-2xl font-bold text-purple-600">
                                {formatCurrency(reportData.revenue.totalRevenue / (reportData.customers.activeCustomers || 1))}
                            </p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">🏆 Top Paying Customers</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left">Rank</th>
                                        <th className="px-6 py-3 text-left">Customer Name</th>
                                        <th className="px-6 py-3 text-right">Total Spent</th>
                                        <th className="px-6 py-3 text-center">Award</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reportData.customers.topCustomers.map((customer, idx) => (
                                        <tr key={idx} className="border-b hover:bg-gray-50">
                                            <td className="px-6 py-3">
                                                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`}
                                            </td>
                                            <td className="px-6 py-3 font-medium">{customer.name}</td>
                                            <td className="px-6 py-3 text-right text-green-600">{formatCurrency(customer.amount)}</td>
                                            <td className="px-6 py-3 text-center">
                                                {idx === 0 && <span className="text-yellow-500">⭐ Gold Member</span>}
                                                {idx === 1 && <span className="text-gray-400">⭐ Silver Member</span>}
                                                {idx === 2 && <span className="text-orange-500">⭐ Bronze Member</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Commission Report */}
            {reportType === 'commission' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-blue-500">
                            <p className="text-gray-500 text-sm">Total Commissions</p>
                            <p className="text-2xl font-bold text-blue-600">{formatCurrency(reportData.commissions.totalCommissions)}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-green-500">
                            <p className="text-gray-500 text-sm">Paid Commissions</p>
                            <p className="text-2xl font-bold text-green-600">{formatCurrency(reportData.commissions.paidCommissions)}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-yellow-500">
                            <p className="text-gray-500 text-sm">Pending Commissions</p>
                            <p className="text-2xl font-bold text-yellow-600">{formatCurrency(reportData.commissions.pendingCommissions)}</p>
                        </div>
                        <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-purple-500">
                            <p className="text-gray-500 text-sm">Active Affiliates</p>
                            <p className="text-2xl font-bold text-purple-600">{reportData.commissions.totalAffiliates}</p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h3 className="text-lg font-semibold">🏆 Top Performing Affiliates</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left">Rank</th>
                                        <th className="px-6 py-3 text-left">Affiliate Name</th>
                                        <th className="px-6 py-3 text-right">Commission Earned</th>
                                        <th className="px-6 py-3 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reportData.commissions.topAffiliates.map((affiliate, idx) => (
                                        <tr key={idx} className="border-b hover:bg-gray-50">
                                            <td className="px-6 py-3">
                                                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`}
                                            </td>
                                            <td className="px-6 py-3 font-medium">{affiliate.name}</td>
                                            <td className="px-6 py-3 text-right text-green-600">{formatCurrency(affiliate.amount)}</td>
                                            <td className="px-6 py-3 text-center">
                                                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Active</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* Export Buttons */}
            <div className="mt-6 flex gap-3 justify-end">
                <button
                    onClick={() => alert('Exporting to PDF...')}
                    className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition flex items-center gap-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Export PDF
                </button>
                <button
                    onClick={() => alert('Exporting to Excel...')}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Export Excel
                </button>
                <button
                    onClick={() => window.print()}
                    className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition flex items-center gap-2"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    Print
                </button>
            </div>
        </div>
    );
}

export default Reports;