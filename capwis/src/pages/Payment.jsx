// src/pages/Payment.jsx
import React, { useState, useEffect } from 'react';

const API_BASE_URL = 'http://localhost:7777/api';

// Map frontend payment methods to database ENUM values
const mapPaymentMethodForAPI = (method) => {
    const methodMap = {
        'card': 'card',
        'Card': 'card',
        'Card Payment': 'card',
        'bank': 'bank_transfer',
        'Bank Transfer': 'bank_transfer',
        'bank_transfer': 'bank_transfer',
        'cash': 'cash',
        'Cash': 'cash'
    };
    return methodMap[method] || 'cash';
};

// Fetch invoice by invoice number (not ID)
const fetchInvoiceByNumber = async (invoiceNumber) => {
    try {
        // First, get all invoices
        const response = await fetch(`${API_BASE_URL}/invoices`);
        const data = await response.json();
        
        if (data.success) {
            // Find invoice where invoice_number matches
            const invoice = data.data.find(inv => inv.invoice_number === invoiceNumber);
            console.log('Found invoice:', invoice);
            return invoice || null;
        }
        return null;
    } catch (error) {
        console.error('Error fetching invoice:', error);
        return null;
    }
};

// Process payment via API
const processPayment = async (paymentData) => {
    try {
        const formData = new FormData();
        formData.append('invoiceId', paymentData.invoiceId);
        formData.append('customer', paymentData.customer);
        formData.append('amount', paymentData.amount);
        formData.append('paymentMethod', paymentData.paymentMethod);
        if (paymentData.receiptFile) {
            formData.append('receipt', paymentData.receiptFile);
        }
        
        const response = await fetch(`${API_BASE_URL}/payment`, {
            method: 'POST',
            body: formData // Don't set Content-Type for FormData
        });
        const data = await response.json();
        console.log('Payment response:', data);
        return data;
    } catch (error) {
        console.error('Payment error:', error);
        return { success: false, message: 'Network error: ' + error.message };
    }
};

const Payment = () => {
    const [invoiceId, setInvoiceId] = useState('');
    const [customer, setCustomer] = useState('');
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('card');
    const [receiptFile, setReceiptFile] = useState(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isCheckingInvoice, setIsCheckingInvoice] = useState(false);
    const [errors, setErrors] = useState({});
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [invoiceDetails, setInvoiceDetails] = useState(null);
    const [invoiceTotal, setInvoiceTotal] = useState(null);
    const [allInvoices, setAllInvoices] = useState([]);

    // Load all invoices on component mount
    useEffect(() => {
        loadAllInvoices();
    }, []);

    const loadAllInvoices = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/invoices`);
            const data = await response.json();
            if (data.success) {
                setAllInvoices(data.data);
                console.log('Loaded invoices:', data.data);
            }
        } catch (error) {
            console.error('Error loading invoices:', error);
        }
    };

    // Auto-fetch invoice details when invoiceId changes
    useEffect(() => {
        const fetchInvoice = async () => {
            if (invoiceId.trim()) {
                setIsCheckingInvoice(true);
                const invoice = await fetchInvoiceByNumber(invoiceId.trim().toUpperCase());
                if (invoice) {
                    setInvoiceDetails(invoice);
                    setCustomer(invoice.customer_name || '');
                    setInvoiceTotal(invoice.total_amount);
                    setPaymentAmount(invoice.total_amount);
                    setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.invoiceId;
                        return newErrors;
                    });
                } else {
                    setInvoiceDetails(null);
                    setInvoiceTotal(null);
                    setErrors(prev => ({
                        ...prev,
                        invoiceId: 'Invoice not found. Please check the Invoice ID.'
                    }));
                }
                setIsCheckingInvoice(false);
            } else {
                setInvoiceDetails(null);
                setInvoiceTotal(null);
            }
        };
        
        const timer = setTimeout(() => {
            if (invoiceId.trim()) {
                fetchInvoice();
            }
        }, 500);
        
        return () => clearTimeout(timer);
    }, [invoiceId]);

    const validateForm = () => {
        const newErrors = {};

        if (!invoiceId.trim()) {
            newErrors.invoiceId = 'Invoice ID is required';
        } else if (!invoiceDetails) {
            newErrors.invoiceId = 'Invoice not found. Please enter a valid Invoice ID';
        } else if (invoiceDetails.status === 'paid') {
            newErrors.invoiceId = 'This invoice is already paid';
        }

        if (!customer.trim()) {
            newErrors.customer = 'Customer name is required';
        } else if (customer.trim().length < 2) {
            newErrors.customer = 'Customer name must be at least 2 characters';
        }

        if (!paymentAmount) {
            newErrors.paymentAmount = 'Payment amount is required';
        } else if (isNaN(paymentAmount) || parseFloat(paymentAmount) <= 0) {
            newErrors.paymentAmount = 'Payment amount must be a positive number';
        } else if (invoiceTotal && parseFloat(paymentAmount) > parseFloat(invoiceTotal)) {
            newErrors.paymentAmount = `Payment cannot exceed invoice total: LKR ${invoiceTotal.toLocaleString()}`;
        }

        if (!paymentMethod) {
            newErrors.paymentMethod = 'Please select a payment method';
        }

        if (!receiptFile) {
            newErrors.receiptFile = 'Receipt file is required';
        } else {
            const maxFileSize = 5 * 1024 * 1024;
            const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
            
            if (receiptFile.size > maxFileSize) {
                newErrors.receiptFile = 'File size must be less than 5MB';
            } else if (!allowedTypes.includes(receiptFile.type)) {
                newErrors.receiptFile = 'Only JPG, PNG, and PDF files are allowed';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setReceiptFile(file);
            if (errors.receiptFile) {
                setErrors(prev => {
                    const newErrors = { ...prev };
                    delete newErrors.receiptFile;
                    return newErrors;
                });
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSuccessMessage('');
        setErrorMessage('');

        if (!validateForm()) {
            return;
        }

        setIsProcessing(true);

        const dbPaymentMethod = mapPaymentMethodForAPI(paymentMethod);
        
        const paymentData = {
            invoiceId: invoiceId.toUpperCase(), // Backend expects invoice_number like "INV-001"
            customer: customer,
            amount: parseFloat(paymentAmount),
            paymentMethod: dbPaymentMethod,
            receiptFile: receiptFile
        };

        console.log('Sending payment data:', paymentData);

        try {
            const result = await processPayment(paymentData);

            if (result.success) {
                setSuccessMessage(
                    `✅ Payment of LKR ${parseFloat(paymentAmount).toLocaleString()} processed successfully!\n` +
                    `Payment ID: ${result.data?.paymentNumber || 'N/A'}`
                );
                
                setInvoiceId('');
                setCustomer('');
                setPaymentAmount('');
                setPaymentMethod('card');
                setReceiptFile(null);
                setInvoiceDetails(null);
                setInvoiceTotal(null);
                setErrors({});
                
                loadAllInvoices();
                
                setTimeout(() => setSuccessMessage(''), 5000);
            } else {
                setErrorMessage(`❌ ${result.message || 'Payment failed'}`);
            }
        } catch (error) {
            setErrorMessage(`❌ Error: ${error.message}`);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleReset = () => {
        setInvoiceId('');
        setCustomer('');
        setPaymentAmount('');
        setPaymentMethod('card');
        setReceiptFile(null);
        setInvoiceDetails(null);
        setInvoiceTotal(null);
        setErrors({});
        setSuccessMessage('');
        setErrorMessage('');
    };

    return (
        <div style={styles.container}>
            <div style={styles.card}>
                <div style={styles.header}>
                    <h1 style={styles.title}>Make Payment</h1>
                </div>

                <div style={styles.body}>
                    {successMessage && (
                        <div style={styles.successAlert}>{successMessage}</div>
                    )}

                    {errorMessage && (
                        <div style={styles.errorAlert}>{errorMessage}</div>
                    )}

                    {/* Available Invoices List */}
                    {allInvoices.length > 0 && (
                        <div style={styles.infoCard}>
                            <div style={styles.infoCardHeader}>
                                <strong>📋 Available Invoices:</strong>
                            </div>
                            {allInvoices.filter(inv => inv.status !== 'paid').map(inv => (
                                <div 
                                    key={inv.invoice_id} 
                                    style={styles.invoiceListItem}
                                    onClick={() => setInvoiceId(inv.invoice_number)}
                                >
                                    <span>{inv.invoice_number}</span>
                                    <span>LKR {inv.total_amount?.toLocaleString()}</span>
                                    <span style={styles.statusBadge}>{inv.status}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Invoice Info Card */}
                    {invoiceDetails && (
                        <div style={styles.infoCard}>
                            <div style={styles.infoRow}>
                                <span style={styles.infoLabel}>Invoice Number:</span>
                                <span style={styles.infoValue}>{invoiceDetails.invoice_number}</span>
                            </div>
                            <div style={styles.infoRow}>
                                <span style={styles.infoLabel}>Total Amount:</span>
                                <span style={styles.infoValue}>LKR {invoiceDetails.total_amount?.toLocaleString()}</span>
                            </div>
                            <div style={styles.infoRow}>
                                <span style={styles.infoLabel}>Due Date:</span>
                                <span style={styles.infoValue}>{invoiceDetails.due_date}</span>
                            </div>
                            <div style={styles.infoRow}>
                                <span style={styles.infoLabel}>Status:</span>
                                <span style={{
                                    ...styles.statusBadge,
                                    backgroundColor: invoiceDetails.status === 'paid' ? '#d4edda' : '#fff3cd',
                                    color: invoiceDetails.status === 'paid' ? '#155724' : '#856404'
                                }}>
                                    {invoiceDetails.status?.toUpperCase()}
                                </span>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div style={styles.formGroup}>
                            <label style={styles.label}>Invoice ID *</label>
                            <div style={styles.inputWrapper}>
                                <input
                                    type="text"
                                    value={invoiceId}
                                    onChange={(e) => setInvoiceId(e.target.value.toUpperCase())}
                                    style={{
                                        ...styles.input,
                                        borderColor: errors.invoiceId ? '#dc3545' : '#ddd'
                                    }}
                                    placeholder="e.g. INV-001, INV-002"
                                />
                                {isCheckingInvoice && (
                                    <span style={styles.checkingIndicator}>Checking...</span>
                                )}
                            </div>
                            {errors.invoiceId && (
                                <p style={styles.errorText}>{errors.invoiceId}</p>
                            )}
                            <p style={styles.fieldHint}>
                                Enter the invoice number to auto-fill customer details
                            </p>
                        </div>

                        <div style={styles.formGroup}>
                            <label style={styles.label}>Customer Name *</label>
                            <input
                                type="text"
                                value={customer}
                                onChange={(e) => setCustomer(e.target.value)}
                                style={{
                                    ...styles.input,
                                    borderColor: errors.customer ? '#dc3545' : '#ddd',
                                    backgroundColor: invoiceDetails ? '#f8f9fa' : 'white'
                                }}
                                placeholder="Enter customer name"
                                readOnly={!!invoiceDetails}
                            />
                            {errors.customer && (
                                <p style={styles.errorText}>{errors.customer}</p>
                            )}
                        </div>

                        <div style={styles.formGroup}>
                            <label style={styles.label}>Payment Amount (LKR) *</label>
                            <input
                                type="number"
                                value={paymentAmount}
                                onChange={(e) => setPaymentAmount(e.target.value)}
                                style={{
                                    ...styles.input,
                                    borderColor: errors.paymentAmount ? '#dc3545' : '#ddd',
                                    backgroundColor: invoiceDetails ? '#f8f9fa' : 'white'
                                }}
                                placeholder="Enter amount"
                                readOnly={!!invoiceDetails}
                            />
                            {errors.paymentAmount && (
                                <p style={styles.errorText}>{errors.paymentAmount}</p>
                            )}
                            {invoiceTotal && (
                                <p style={styles.fieldHint}>
                                    Invoice total: LKR {invoiceTotal.toLocaleString()}
                                </p>
                            )}
                        </div>

                        <div style={styles.formGroup}>
                            <label style={styles.label}>Payment Method *</label>
                            <div style={styles.radioGroup}>
                                <label style={styles.radioLabel}>
                                    <input type="radio" value="card" checked={paymentMethod === 'card'} onChange={(e) => setPaymentMethod(e.target.value)} />
                                    Card Payment
                                </label>
                                <label style={styles.radioLabel}>
                                    <input type="radio" value="bank" checked={paymentMethod === 'bank'} onChange={(e) => setPaymentMethod(e.target.value)} />
                                    Bank Transfer
                                </label>
                                <label style={styles.radioLabel}>
                                    <input type="radio" value="cash" checked={paymentMethod === 'cash'} onChange={(e) => setPaymentMethod(e.target.value)} />
                                    Cash
                                </label>
                            </div>
                            {errors.paymentMethod && (
                                <p style={styles.errorText}>{errors.paymentMethod}</p>
                            )}
                        </div>

                        <div style={styles.formGroup}>
                            <label style={styles.label}>Upload Receipt *</label>
                            <div style={styles.fileInputWrapper}>
                                <input type="file" onChange={handleFileChange} style={styles.fileInput} accept="image/*,application/pdf" id="receipt-upload" />
                                <label htmlFor="receipt-upload" style={styles.fileLabel}>
                                    {receiptFile ? receiptFile.name : 'Choose File'}
                                </label>
                                {receiptFile && <span style={styles.fileSuccess}>✓ Valid file</span>}
                            </div>
                            {errors.receiptFile && <p style={styles.errorText}>{errors.receiptFile}</p>}
                            <p style={styles.fileHint}>Supported: JPG, PNG, PDF (Max 5MB)</p>
                        </div>

                        <div style={styles.buttonGroup}>
                            <button type="button" style={styles.cancelBtn} onClick={handleReset}>Cancel</button>
                            <button type="submit" style={styles.payBtn} disabled={isProcessing || isCheckingInvoice}>
                                {isProcessing ? 'Processing...' : 'Pay Now'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

const styles = {
    container: {
        minHeight: '100vh',
        background: '#f5f7fa',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        fontFamily: 'system-ui, -apple-system, sans-serif'
    },
    card: {
        maxWidth: '550px',
        width: '100%',
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
        overflow: 'hidden'
    },
    header: {
        background: '#1a1a2e',
        padding: '20px 24px'
    },
    title: {
        color: 'white',
        fontSize: '22px',
        fontWeight: '600',
        margin: 0
    },
    body: {
        padding: '24px'
    },
    successAlert: {
        marginBottom: '20px',
        padding: '12px 16px',
        background: '#d4edda',
        border: '1px solid #c3e6cb',
        borderRadius: '6px',
        color: '#155724',
        fontSize: '14px',
        whiteSpace: 'pre-line'
    },
    errorAlert: {
        marginBottom: '20px',
        padding: '12px 16px',
        background: '#f8d7da',
        border: '1px solid #f5c6cb',
        borderRadius: '6px',
        color: '#721c24',
        fontSize: '14px'
    },
    infoCard: {
        marginBottom: '20px',
        padding: '16px',
        background: '#f0f7ff',
        borderRadius: '8px',
        border: '1px solid #cce5ff'
    },
    infoCardHeader: {
        marginBottom: '10px',
        paddingBottom: '8px',
        borderBottom: '1px solid #cce5ff',
        fontWeight: '600'
    },
    invoiceListItem: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '8px 12px',
        margin: '4px 0',
        backgroundColor: 'white',
        borderRadius: '6px',
        cursor: 'pointer'
    },
    infoRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '8px 0',
        borderBottom: '1px solid #e0e0e0'
    },
    infoLabel: { fontWeight: '600', color: '#555' },
    infoValue: { color: '#333' },
    statusBadge: { padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' },
    formGroup: { marginBottom: '20px' },
    label: { display: 'block', marginBottom: '8px', color: '#333', fontSize: '14px', fontWeight: '500' },
    inputWrapper: { position: 'relative' },
    input: {
        width: '100%',
        padding: '10px 12px',
        fontSize: '16px',
        border: '1px solid #ddd',
        borderRadius: '6px',
        outline: 'none',
        boxSizing: 'border-box'
    },
    checkingIndicator: { position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: '#666' },
    errorText: { color: '#dc3545', fontSize: '13px', marginTop: '6px', marginBottom: 0 },
    fieldHint: { color: '#999', fontSize: '12px', marginTop: '6px', marginBottom: 0 },
    radioGroup: { display: 'flex', gap: '20px', flexWrap: 'wrap' },
    radioLabel: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' },
    fileInputWrapper: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        flexWrap: 'wrap',
        padding: '8px',
        border: '1px solid #ddd',
        borderRadius: '6px',
        backgroundColor: '#f9f9f9'
    },
    fileInput: { display: 'none' },
    fileLabel: {
        display: 'inline-block',
        padding: '10px 16px',
        fontSize: '14px',
        fontWeight: '500',
        background: '#f0f0f0',
        color: '#333',
        border: '1px solid #ddd',
        borderRadius: '6px',
        cursor: 'pointer'
    },
    fileSuccess: { fontSize: '13px', color: '#28a745', fontWeight: '500' },
    fileHint: { fontSize: '12px', color: '#999', marginTop: '6px', marginBottom: 0 },
    buttonGroup: { display: 'flex', gap: '12px', marginTop: '24px' },
    cancelBtn: {
        flex: 1,
        padding: '12px',
        fontSize: '14px',
        fontWeight: '500',
        background: 'white',
        color: '#666',
        border: '1px solid #ddd',
        borderRadius: '6px',
        cursor: 'pointer'
    },
    payBtn: {
        flex: 1,
        padding: '12px',
        fontSize: '14px',
        fontWeight: '600',
        background: '#007bff',
        color: 'white',
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer'
    }
};

export default Payment;