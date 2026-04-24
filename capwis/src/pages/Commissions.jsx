// src/pages/Commission.jsx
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
import { Bar, Pie, Line } from 'react-chartjs-2';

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

function Commission() {
    const [loading, setLoading] = useState(true);
    const [commissions, setCommissions] = useState([]);
    const [affiliates, setAffiliates] = useState([]);
    const [summary, setSummary] = useState({
        total_commissions: 0,
        pending_commissions: 0,
        paid_commissions: 0,
        total_affiliates: 0,
        active_affiliates: 0
    });
    
    const [selectedCommission, setSelectedCommission] = useState(null);
    const [showPayModal, setShowPayModal] = useState(false);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [filterStatus, setFilterStatus] = useState('all');
    const [dateRange, setDateRange] = useState('last30days');
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
    const [paymentReference, setPaymentReference] = useState('');
    const [processing, setProcessing] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    // Fetch data on load
    useEffect(() => {
        fetchCommissionData();
        fetchAffiliates();
    }, []);

    const fetchCommissionData = async () => {
        setLoading(true);
        try {
            const commissionsRes = await fetch(`${API_BASE_URL}/commission`);
            const commissionsData = await commissionsRes.json();
            if (commissionsData.success) {
                setCommissions(commissionsData.data || []);
                
                const total = commissionsData.data.reduce((sum, c) => sum + c.amount, 0);
                const pending = commissionsData.data.filter(c => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0);
                const paid = commissionsData.data.filter(c => c.status === 'paid').reduce((sum, c) => sum + c.amount, 0);
                const uniqueAffiliates = [...new Set(commissionsData.data.map(c => c.affiliate_name))];
                
                setSummary({
                    total_commissions: total,
                    pending_commissions: pending,
                    paid_commissions: paid,
                    total_affiliates: uniqueAffiliates.length,
                    active_affiliates: uniqueAffiliates.length
                });
            }
        } catch (error) {
            console.error('Error fetching commissions:', error);
            setErrorMessage('Failed to load commission data');
        } finally {
            setLoading(false);
        }
    };

    const fetchAffiliates = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/users?type=affiliate`);
            const data = await response.json();
            if (data.success) {
                setAffiliates(data.data);
            }
        } catch (error) {
            console.error('Error fetching affiliates:', error);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' }).format(amount || 0);
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString();
    };

    const filteredCommissions = commissions.filter(comm => {
        if (filterStatus === 'all') return true;
        return comm.status === filterStatus;
    });

    // Chart data for commission trends
    const commissionTrendData = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [
            {
                label: 'Commissions Earned (LKR)',
                data: [12500, 14200, 13800, 15600, 16800, 17200, 18500, 19200, 20100, 21500, 22800, 24500],
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4,
            },
        ],
    };

    // Chart data for commission distribution
    const commissionDistributionData = {
        labels: ['Pending', 'Paid', 'Cancelled'],
        datasets: [
            {
                data: [
                    summary.pending_commissions,
                    summary.paid_commissions,
                    summary.total_commissions - summary.pending_commissions - summary.paid_commissions
                ],
                backgroundColor: ['#f59e0b', '#10b981', '#ef4444'],
                borderWidth: 0,
            },
        ],
    };

    // Top affiliates chart
    const topAffiliatesData = {
        labels: commissions.slice(0, 5).map(c => c.affiliate_name || 'Unknown'),
        datasets: [
            {
                label: 'Commission Earned (LKR)',
                data: commissions.slice(0, 5).map(c => c.amount),
                backgroundColor: '#3b82f6',
                borderRadius: 5,
            },
        ],
    };

    const handlePayCommission = (commission) => {
        setSelectedCommission(commission);
        setPaymentAmount(commission.amount);
        setShowPayModal(true);
    };

    const processPayment = async () => {
        if (!paymentAmount || paymentAmount <= 0) {
            setErrorMessage('Please enter a valid amount');
            return;
        }

        setProcessing(true);
        setErrorMessage('');

        try {
            const response = await fetch(`${API_BASE_URL}/commission/${selectedCommission.commission_id}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: 'paid',
                    paid_date: new Date().toISOString()
                })
            });

            const data = await response.json();

            if (data.success) {
                setSuccessMessage(`Commission of ${formatCurrency(paymentAmount)} paid successfully!`);
                setShowPayModal(false);
                fetchCommissionData();
                resetPaymentForm();
                setTimeout(() => setSuccessMessage(''), 3000);
            } else {
                setErrorMessage(data.message || 'Payment failed');
            }
        } catch (error) {
            setErrorMessage('Error processing payment');
        } finally {
            setProcessing(false);
        }
    };

    const resetPaymentForm = () => {
        setPaymentAmount('');
        setPaymentMethod('bank_transfer');
        setPaymentReference('');
        setSelectedCommission(null);
    };

    const viewCommissionDetails = (commission) => {
        setSelectedCommission(commission);
        setShowDetailsModal(true);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading commission data...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 bg-gray-50 min-h-screen">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-800">Commissions</h1>
                <p className="text-gray-500">Track and manage affiliate commissions</p>
            </div>

            {/* Success/Error Messages */}
            {successMessage && (
                <div className="mb-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
                    {successMessage}
                </div>
            )}
            {errorMessage && (
                <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
                    {errorMessage}
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-blue-500">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-gray-500 text-sm">Total Commissions</p>
                            <p className="text-2xl font-bold text-blue-600">{formatCurrency(summary.total_commissions)}</p>
                        </div>
                        <div className="bg-blue-100 p-3 rounded-lg">
                            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-yellow-500">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-gray-500 text-sm">Pending Commissions</p>
                            <p className="text-2xl font-bold text-yellow-600">{formatCurrency(summary.pending_commissions)}</p>
                        </div>
                        <div className="bg-yellow-100 p-3 rounded-lg">
                            <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-green-500">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-gray-500 text-sm">Paid Commissions</p>
                            <p className="text-2xl font-bold text-green-600">{formatCurrency(summary.paid_commissions)}</p>
                        </div>
                        <div className="bg-green-100 p-3 rounded-lg">
                            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-md p-5 border-l-4 border-purple-500">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-gray-500 text-sm">Active Affiliates</p>
                            <p className="text-2xl font-bold text-purple-600">{summary.active_affiliates}</p>
                        </div>
                        <div className="bg-purple-100 p-3 rounded-lg">
                            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">📈 Commission Trend</h3>
                    <Line data={commissionTrendData} options={{ responsive: true, maintainAspectRatio: true }} />
                </div>
                <div className="bg-white rounded-xl shadow-md p-6">
                    <h3 className="text-lg font-semibold mb-4">🥧 Commission Distribution</h3>
                    <Pie data={commissionDistributionData} options={{ responsive: true, maintainAspectRatio: true }} />
                </div>
            </div>

            {/* Top Affiliates Chart */}
            <div className="bg-white rounded-xl shadow-md p-6 mb-6">
                <h3 className="text-lg font-semibold mb-4">🏆 Top Performing Affiliates</h3>
                <Bar data={topAffiliatesData} options={{ responsive: true, maintainAspectRatio: true }} />
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl shadow-md p-4 mb-6">
                <div className="flex flex-wrap gap-4 items-center justify-between">
                    <div className="flex gap-4">
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="all">All Status</option>
                            <option value="pending">Pending</option>
                            <option value="paid">Paid</option>
                            <option value="approved">Approved</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                        <select
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                            className="border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="last30days">Last 30 Days</option>
                            <option value="last90days">Last 90 Days</option>
                            <option value="thisyear">This Year</option>
                        </select>
                    </div>
                    <button
                        onClick={fetchCommissionData}
                        className="text-blue-600 hover:text-blue-700 flex items-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Refresh
                    </button>
                </div>
            </div>

            {/* Commissions Table */}
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h3 className="text-lg font-semibold">Commission Transactions</h3>
                    <p className="text-sm text-gray-500">Showing {filteredCommissions.length} commissions</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Commission ID</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Affiliate</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Invoice ID</th>
                                <th className="px-6 py-3 text-right text-sm font-medium text-gray-500">Base Amount</th>
                                <th className="px-6 py-3 text-right text-sm font-medium text-gray-500">Rate</th>
                                <th className="px-6 py-3 text-right text-sm font-medium text-gray-500">Commission</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Date</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-500">Status</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-500">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCommissions.length === 0 ? (
                                <tr>
                                    <td colSpan="9" className="px-6 py-8 text-center text-gray-500">
                                        No commissions found
                                    </td>
                                </tr>
                            ) : (
                                filteredCommissions.map((comm) => (
                                    <tr key={comm.commission_id} className="border-b hover:bg-gray-50">
                                        <td className="px-6 py-3 font-medium text-blue-600">#{comm.commission_number || comm.commission_id}</td>
                                        <td className="px-6 py-3">{comm.affiliate_name}</td>
                                        <td className="px-6 py-3">{comm.invoice_number || 'N/A'}</td>
                                        <td className="px-6 py-3 text-right">{formatCurrency(comm.source_amount || comm.amount * 20)}</td>
                                        <td className="px-6 py-3 text-right">{comm.rate || 5}%</td>
                                        <td className="px-6 py-3 text-right font-semibold text-green-600">{formatCurrency(comm.amount)}</td>
                                        <td className="px-6 py-3">{formatDate(comm.earned_date || comm.created_at)}</td>
                                        <td className="px-6 py-3 text-center">
                                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                                                comm.status === 'paid' ? 'bg-green-100 text-green-700' :
                                                comm.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                                                comm.status === 'approved' ? 'bg-blue-100 text-blue-700' :
                                                'bg-red-100 text-red-700'
                                            }`}>
                                                {comm.status?.toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button
                                                    onClick={() => viewCommissionDetails(comm)}
                                                    className="text-blue-600 hover:text-blue-800"
                                                    title="View Details"
                                                >
                                                    👁️
                                                </button>
                                                {comm.status === 'pending' && (
                                                    <button
                                                        onClick={() => handlePayCommission(comm)}
                                                        className="text-green-600 hover:text-green-800"
                                                        title="Pay Commission"
                                                    >
                                                        💰
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Payment Modal */}
            {showPayModal && selectedCommission && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
                        <div className="border-b px-6 py-4 flex justify-between items-center">
                            <h2 className="text-xl font-bold text-gray-800">Pay Commission</h2>
                            <button onClick={() => setShowPayModal(false)} className="text-gray-400 hover:text-gray-600">
                                ✕
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                                <div className="flex justify-between mb-2">
                                    <span className="text-gray-600">Affiliate:</span>
                                    <span className="font-semibold">{selectedCommission.affiliate_name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Commission Amount:</span>
                                    <span className="font-semibold text-green-600">{formatCurrency(selectedCommission.amount)}</span>
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                                <select
                                    value={paymentMethod}
                                    onChange={(e) => setPaymentMethod(e.target.value)}
                                    className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="bank_transfer">Bank Transfer</option>
                                    <option value="digital_wallet">Digital Wallet</option>
                                    <option value="cash">Cash</option>
                                    <option value="cheque">Cheque</option>
                                </select>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Reference Number</label>
                                <input
                                    type="text"
                                    value={paymentReference}
                                    onChange={(e) => setPaymentReference(e.target.value)}
                                    placeholder="Transaction reference"
                                    className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowPayModal(false)}
                                    className="flex-1 px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={processPayment}
                                    disabled={processing}
                                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                                >
                                    {processing ? 'Processing...' : 'Confirm Payment'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Commission Details Modal */}
            {showDetailsModal && selectedCommission && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
                        <div className="border-b px-6 py-4 flex justify-between items-center bg-gradient-to-r from-blue-600 to-blue-700 rounded-t-xl">
                            <h2 className="text-xl font-bold text-white">Commission Details</h2>
                            <button onClick={() => setShowDetailsModal(false)} className="text-white hover:text-gray-200">
                                ✕
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="space-y-3">
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Commission ID:</span>
                                    <span className="text-gray-800">#{selectedCommission.commission_number || selectedCommission.commission_id}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Affiliate Name:</span>
                                    <span className="text-gray-800">{selectedCommission.affiliate_name}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Email:</span>
                                    <span className="text-gray-800">{selectedCommission.affiliate_email || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Invoice ID:</span>
                                    <span className="text-gray-800">{selectedCommission.invoice_number || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Base Amount:</span>
                                    <span className="text-gray-800">{formatCurrency(selectedCommission.source_amount || selectedCommission.amount * 20)}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Commission Rate:</span>
                                    <span className="text-gray-800">{selectedCommission.rate || 5}%</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Commission Amount:</span>
                                    <span className="text-green-600 font-bold">{formatCurrency(selectedCommission.amount)}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Earned Date:</span>
                                    <span className="text-gray-800">{formatDate(selectedCommission.earned_date || selectedCommission.created_at)}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b">
                                    <span className="font-medium text-gray-600">Status:</span>
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                                        selectedCommission.status === 'paid' ? 'bg-green-100 text-green-700' :
                                        selectedCommission.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                                    }`}>
                                        {selectedCommission.status?.toUpperCase()}
                                    </span>
                                </div>
                                {selectedCommission.paid_date && (
                                    <div className="flex justify-between py-2 border-b">
                                        <span className="font-medium text-gray-600">Paid Date:</span>
                                        <span className="text-gray-800">{formatDate(selectedCommission.paid_date)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between py-2">
                                    <span className="font-medium text-gray-600">Formula:</span>
                                    <span className="text-gray-800">{formatCurrency(selectedCommission.source_amount || selectedCommission.amount * 20)} × {selectedCommission.rate || 5}% = {formatCurrency(selectedCommission.amount)}</span>
                                </div>
                            </div>
                            <div className="mt-6 flex justify-end">
                                <button
                                    onClick={() => setShowDetailsModal(false)}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Commission;