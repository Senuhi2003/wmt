import { useState, useEffect } from 'react'

// API Service - Add this at the top of your file
const API_BASE_URL = 'http://localhost:7777/api';

// API Functions
const fetchInvoices = async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`);
        const data = await response.json();
        return data.success ? data.data : [];
    } catch (error) {
        console.error('Error fetching invoices:', error);
        return [];
    }
};

const createInvoiceAPI = async (invoiceData) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invoiceData)
        });
        const result = await response.json();
        console.log('Invoice creation response:', result);
        return result;
    } catch (error) {
        console.error('Error creating invoice:', error);
        return { success: false, error: error.message };
    }
};

const deleteInvoiceAPI = async (id) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}`, {
            method: 'DELETE'
        });
        return await response.json();
    } catch (error) {
        console.error('Error deleting invoice:', error);
        return { success: false, error: error.message };
    }
};

const sendInvoiceEmailAPI = async (id, customMessage) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}/send-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ custom_message: customMessage })
        });
        return await response.json();
    } catch (error) {
        console.error('Error sending email:', error);
        return { success: false, error: error.message };
    }
};

function Invoice() {
    // State for invoices from database
    const [invoices, setInvoices] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    
    const [selectedInvoice, setSelectedInvoice] = useState(null)
    const [showForm, setShowForm] = useState(false)
    const [showEmailModal, setShowEmailModal] = useState(false)
    const [emailInvoice, setEmailInvoice] = useState(null)
    const [emailSending, setEmailSending] = useState(false)
    const [customMessage, setCustomMessage] = useState("")
    
    // Form state
    const [formData, setFormData] = useState({
        user_id: 2,  // Default customer ID (change as needed)
        user_type: "customer",
        client: "",
        email: "",
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: "",
        items: [{ description: "", quantity: 1, unit_price: 0 }],
        tax_rate: 8,
        discount_amount: 0,
        notes: ""
    })

    // Load invoices from database when page loads
    useEffect(() => {
        loadInvoices()
    }, [])

    // Fetch invoices from backend API
    const loadInvoices = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await fetchInvoices()
            console.log('Fetched invoices from database:', data)
            setInvoices(data)
        } catch (err) {
            console.error('Failed to load invoices:', err)
            setError('Failed to load invoices. Please check if backend is running on port 5000.')
        } finally {
            setLoading(false)
        }
    }

    // Calculate totals for form
    const calculateSubtotal = () => {
        return formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)
    }

    const calculateTax = () => {
        return (calculateSubtotal() * formData.tax_rate) / 100
    }

    const calculateTotal = () => {
        return calculateSubtotal() + calculateTax() - formData.discount_amount
    }

    // Add new item row
    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { description: "", quantity: 1, unit_price: 0 }]
        })
    }

    // Remove item row
    const removeItem = (index) => {
        const newItems = formData.items.filter((_, i) => i !== index)
        setFormData({ ...formData, items: newItems })
    }

    // Update item field
    const updateItem = (index, field, value) => {
        const newItems = [...formData.items]
        newItems[index][field] = field === 'quantity' || field === 'unit_price' ? parseFloat(value) || 0 : value
        setFormData({ ...formData, items: newItems })
    }

    // Create new invoice in database
    const createInvoice = async () => {
        if (!formData.client || !formData.email || !formData.dueDate) {
            alert("Please fill all required fields (Customer Name, Email, Due Date)")
            return
        }

        // Check that at least one item has description and price
        const validItems = formData.items.filter(item => item.description && item.unit_price > 0)
        if (validItems.length === 0) {
            alert("Please add at least one item with description and price")
            return
        }

        // Only include items with valid data
        const cleanedItems = formData.items.filter(item => item.description.trim())

        // Prepare data for API
        const invoiceData = {
            user_id: formData.user_id,
            user_type: formData.user_type,
            customer_name: formData.client.trim(),
            customer_email: formData.email.trim(),
            invoice_date: formData.invoiceDate,
            due_date: formData.dueDate,
            items: cleanedItems.map(item => ({
                description: item.description.trim(),
                quantity: parseInt(item.quantity) || 1,
                unit_price: parseFloat(item.unit_price) || 0
            })),
            tax_rate: parseFloat(formData.tax_rate) || 0,
            discount_amount: parseFloat(formData.discount_amount) || 0,
            notes: formData.notes.trim()
        }

        console.log('Sending invoice data:', invoiceData)
        const result = await createInvoiceAPI(invoiceData)
        console.log('API Response:', result)
        
        if (result.success) {
            alert(`Invoice ${result.data.invoice_number} created successfully!`)
            setShowForm(false)
            resetForm()
            await loadInvoices() // Refresh the list from database
        } else {
            // Show detailed error messages
            let errorMessage = result.message || 'Failed to create invoice'
            if (result.errors && Array.isArray(result.errors)) {
                errorMessage += ':\n' + result.errors.join('\n')
            } else if (result.error) {
                errorMessage += ': ' + result.error
            }
            alert(errorMessage)
        }
    }

    // Delete invoice from database
    const handleDeleteInvoice = async (id) => {
        if (window.confirm('Are you sure you want to delete this invoice?')) {
            const result = await deleteInvoiceAPI(id)
            if (result.success) {
                alert('Invoice deleted successfully!')
                await loadInvoices() // Refresh the list
            } else {
                alert('Failed to delete invoice: ' + result.message)
            }
        }
    }

    // Reset form
    const resetForm = () => {
        setFormData({
            user_id: 2,
            user_type: "customer",
            client: "",
            email: "",
            invoiceDate: new Date().toISOString().split('T')[0],
            dueDate: "",
            items: [{ description: "", quantity: 1, unit_price: 0 }],
            tax_rate: 8,
            discount_amount: 0,
            notes: ""
        })
    }

    // Generate Invoice HTML for Email
    const generateInvoiceHTML = (invoice) => {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>Invoice ${invoice.invoice_number}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
                    .invoice-container { max-width: 800px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); overflow: hidden; }
                    .invoice-header { background: linear-gradient(135deg, #1e3c72, #2a5298); color: white; padding: 30px; text-align: center; }
                    .invoice-header h1 { margin: 0; font-size: 28px; }
                    .invoice-header p { margin: 5px 0 0; opacity: 0.9; }
                    .invoice-body { padding: 30px; }
                    .invoice-info { display: flex; justify-content: space-between; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #eee; }
                    .info-section h3 { margin: 0 0 10px; color: #2a5298; }
                    .info-section p { margin: 5px 0; color: #666; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
                    th { background: #f8f9fa; padding: 12px; text-align: left; border-bottom: 2px solid #dee2e6; }
                    td { padding: 12px; border-bottom: 1px solid #dee2e6; }
                    .text-right { text-align: right; }
                    .summary { max-width: 300px; margin-left: auto; }
                    .summary-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
                    .summary-row.total { border-top: 2px solid #2a5298; border-bottom: none; font-weight: bold; font-size: 18px; margin-top: 10px; padding-top: 10px; }
                    .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; }
                    .status-paid { background: #d4edda; color: #155724; }
                    .status-pending { background: #fff3cd; color: #856404; }
                    .status-overdue { background: #f8d7da; color: #721c24; }
                    .invoice-footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; }
                </style>
            </head>
            <body>
                <div class="invoice-container">
                    <div class="invoice-header">
                        <h1>CAPWIS INVOICE</h1>
                        <p>Centralized Auto-Parts and Workshop Inquiry System</p>
                    </div>
                    <div class="invoice-body">
                        <div class="invoice-info">
                            <div class="info-section">
                                <h3>Bill To:</h3>
                                <p><strong>${invoice.customer_name || invoice.client}</strong></p>
                                <p>${invoice.customer_email || invoice.email}</p>
                            </div>
                            <div class="info-section">
                                <h3>Invoice Details:</h3>
                                <p><strong>Invoice Number:</strong> ${invoice.invoice_number}</p>
                                <p><strong>Invoice Date:</strong> ${invoice.invoice_date}</p>
                                <p><strong>Due Date:</strong> ${invoice.due_date}</p>
                                <p><strong>Status:</strong> <span class="status-badge status-${invoice.status}">${invoice.status?.toUpperCase()}</span></p>
                            </div>
                        </div>
                        <table>
                            <thead><tr><th>Description</th><th class="text-right">Quantity</th><th class="text-right">Unit Price</th><th class="text-right">Total</th></tr></thead>
                            <tbody>
                                ${invoice.items && invoice.items.map(item => `
                                    <tr>
                                        <td>${item.description}</td>
                                        <td class="text-right">${item.quantity}</td>
                                        <td class="text-right">$${parseFloat(item.unit_price).toLocaleString()}</td>
                                        <td class="text-right">$${(item.quantity * item.unit_price).toLocaleString()}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        <div class="summary">
                            <div class="summary-row"><span>Subtotal:</span><span>$${parseFloat(invoice.subtotal).toLocaleString()}</span></div>
                            <div class="summary-row"><span>Tax (${invoice.tax_rate}%):</span><span>$${parseFloat(invoice.tax_amount).toLocaleString()}</span></div>
                            <div class="summary-row"><span>Discount:</span><span>$${parseFloat(invoice.discount_amount).toLocaleString()}</span></div>
                            <div class="summary-row total"><span>Total:</span><span>$${parseFloat(invoice.total_amount).toLocaleString()}</span></div>
                        </div>
                        ${invoice.notes ? `<div style="margin-top: 30px; padding: 15px; background: #f8f9fa; border-radius: 8px;"><strong>Notes:</strong><p style="margin: 5px 0 0; color: #666;">${invoice.notes}</p></div>` : ''}
                    </div>
                    <div class="invoice-footer">
                        <p>Thank you for your business!</p>
                        <p>CAPWIS Auto Parts | 123 Main Street, Colombo, Sri Lanka | +94 11 234 5678</p>
                        <p>This is a computer-generated invoice. No signature required.</p>
                    </div>
                </div>
            </body>
            </html>
        `
    }

    // Open Email Modal
    const openEmailModal = (invoice) => {
        const defaultMessage = `Dear ${invoice.customer_name || invoice.client},\n\nPlease find your invoice attached below.\n\nInvoice Details:\n• Invoice Number: ${invoice.invoice_number}\n• Amount: $${invoice.total_amount?.toLocaleString()}\n• Due Date: ${invoice.due_date}\n\nPlease make the payment by the due date.\n\nThank you for your business!\n\nBest regards,\nCAPWIS Team`
        
        setEmailInvoice(invoice)
        setCustomMessage(defaultMessage)
        setShowEmailModal(true)
    }

    // Send Email
    const sendInvoiceEmail = async () => {
        setEmailSending(true)
        
        const result = await sendInvoiceEmailAPI(emailInvoice.invoice_id, customMessage)
        
        console.log('Email sending result:', result)
        
        if (result.success) {
            alert(`✅ Invoice sent successfully to ${emailInvoice.customer_email}!`)
            setShowEmailModal(false)
            setEmailInvoice(null)
        } else if (result.warning && result.skip_reason === 'email_not_configured') {
            // Email not configured but invoice exists
            alert(`⚠️ ${result.message}\n\nYour invoice has been created successfully. You can send it manually or configure email settings.`)
            setShowEmailModal(false)
            setEmailInvoice(null)
        } else {
            alert('❌ Failed to send email:\n' + (result.message || result.error || 'Unknown error'))
        }
        setEmailSending(false)
    }

    const getStatusBadge = (status) => {
        const colors = {
            paid: 'bg-green-100 text-green-700',
            pending: 'bg-yellow-100 text-yellow-700',
            overdue: 'bg-red-100 text-red-700',
            draft: 'bg-gray-100 text-gray-700',
            sent: 'bg-blue-100 text-blue-700'
        }
        return colors[status] || 'bg-gray-100 text-gray-700'
    }

    // Calculate statistics from database data
    const totalRevenue = invoices
        .filter(inv => inv.status === 'paid')
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0)
    
    const totalPending = invoices
        .filter(inv => inv.status === 'pending')
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0)

    const subtotal = calculateSubtotal()
    const taxAmount = calculateTax()
    const totalAmount = calculateTotal()

    // Show loading state
    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading invoices from database...</p>
                </div>
            </div>
        )
    }

    // Show error state
    if (error) {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 m-6">
                <h3 className="text-red-800 font-semibold">Connection Error</h3>
                <p className="text-red-600 mt-1">{error}</p>
                <p className="text-red-600 text-sm mt-2">Make sure your backend server is running on port 5000</p>
                <button 
                    onClick={loadInvoices}
                    className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                >
                    Retry Connection
                </button>
            </div>
        )
    }

    return (
        <div className="p-6">
            {/* Header with Title and Button */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800">Invoices</h1>
                    <p className="text-gray-500 mt-1">
                        {invoices.length} invoices found in database
                    </p>
                </div>
                <button 
                    onClick={() => setShowForm(!showForm)}
                    className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition duration-200 flex items-center gap-2 shadow-md"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    New Invoice
                </button>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-white rounded-lg shadow-md p-6">
                    <p className="text-gray-500 text-sm">Total Revenue</p>
                    <p className="text-2xl font-bold text-green-600">${(totalRevenue + totalPending).toLocaleString()}</p>
                    <p className="text-sm text-gray-400">from all invoices</p>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                    <p className="text-gray-500 text-sm">Pending Payments</p>
                    <p className="text-2xl font-bold text-yellow-600">${totalPending.toLocaleString()}</p>
                    <p className="text-sm text-gray-400">awaiting payment</p>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                    <p className="text-gray-500 text-sm">Completed Payments</p>
                    <p className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</p>
                    <p className="text-sm text-gray-400">successfully paid</p>
                </div>
            </div>

            {/* Create Invoice Form Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl mx-4 my-8 max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
                            <h2 className="text-2xl font-bold text-gray-800">Create New Invoice</h2>
                            <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Customer Name *</label>
                                    <input type="text" value={formData.client} onChange={(e) => setFormData({...formData, client: e.target.value})} placeholder="Enter customer name" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                                    <input type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} placeholder="customer@example.com" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Invoice Date</label>
                                    <input type="date" value={formData.invoiceDate} onChange={(e) => setFormData({...formData, invoiceDate: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">Due Date *</label>
                                    <input type="date" value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </div>
                            </div>
                            <div className="mb-6">
                                <div className="flex justify-between items-center mb-3">
                                    <h3 className="text-lg font-semibold text-gray-800">Items</h3>
                                    <button onClick={addItem} className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                        Add Item
                                    </button>
                                </div>
                                <div className="border rounded-lg overflow-hidden">
                                    <table className="w-full">
                                        <thead className="bg-gray-50"><tr><th className="px-4 py-2 text-left">Description</th><th className="px-4 py-2 text-center w-24">Qty</th><th className="px-4 py-2 text-right w-32">Price</th><th className="px-4 py-2 text-right w-32">Total</th><th className="w-12"></th></tr></thead>
                                        <tbody>
                                            {formData.items.map((item, index) => (
                                                <tr key={index} className="border-t">
                                                    <td className="px-4 py-2"><input type="text" value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)} placeholder="Item description" className="w-full px-2 py-1 border rounded" /></td>
                                                    <td className="px-4 py-2"><input type="number" value={item.quantity} onChange={(e) => updateItem(index, 'quantity', e.target.value)} min="1" className="w-full px-2 py-1 text-center border rounded" /></td>
                                                    <td className="px-4 py-2"><input type="number" value={item.unit_price} onChange={(e) => updateItem(index, 'unit_price', e.target.value)} min="0" className="w-full px-2 py-1 text-right border rounded" /></td>
                                                    <td className="px-4 py-2 text-right font-medium">${(item.quantity * item.unit_price).toLocaleString()}</td>
                                                    <td className="px-4 py-2 text-center">{formData.items.length > 1 && <button onClick={() => removeItem(index)} className="text-red-500">✕</button>}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                <div><label className="block text-sm font-medium text-gray-700 mb-2">Tax (%)</label><input type="number" value={formData.tax_rate} onChange={(e) => setFormData({...formData, tax_rate: parseFloat(e.target.value) || 0})} className="w-full px-3 py-2 border rounded-lg" /></div>
                                <div><label className="block text-sm font-medium text-gray-700 mb-2">Discount (LKR)</label><input type="number" value={formData.discount_amount} onChange={(e) => setFormData({...formData, discount_amount: parseFloat(e.target.value) || 0})} className="w-full px-3 py-2 border rounded-lg" /></div>
                            </div>
                            <div className="mb-6"><label className="block text-sm font-medium text-gray-700 mb-2">Notes</label><textarea rows="3" value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} placeholder="Additional notes..." className="w-full px-3 py-2 border rounded-lg" /></div>
                            <div className="bg-gray-50 rounded-lg p-6 mb-6">
                                <div className="space-y-2 max-w-md ml-auto">
                                    <div className="flex justify-between"><span>Subtotal:</span><span>LKR {subtotal.toLocaleString()}</span></div>
                                    <div className="flex justify-between"><span>Tax ({formData.tax_rate}%):</span><span>LKR {taxAmount.toLocaleString()}</span></div>
                                    <div className="flex justify-between"><span>Discount:</span><span>LKR {formData.discount_amount.toLocaleString()}</span></div>
                                    <div className="border-t pt-2 mt-2"><div className="flex justify-between font-bold text-lg"><span>Total:</span><span className="text-blue-600">LKR {totalAmount.toLocaleString()}</span></div></div>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 border-t pt-6">
                                <button onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
                                <button onClick={createInvoice} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Create Invoice</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Send Email Modal */}
            {showEmailModal && emailInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
                        <div className="border-b px-6 py-4 flex justify-between items-center sticky top-0 bg-white">
                            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Send Invoice to Customer
                            </h2>
                            <button onClick={() => setShowEmailModal(false)} className="text-gray-400 hover:text-gray-600">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="bg-blue-50 rounded-lg p-4 mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">{emailInvoice.customer_name?.charAt(0) || emailInvoice.client?.charAt(0)}</div>
                                    <div><p className="font-semibold text-gray-800 text-lg">{emailInvoice.customer_name || emailInvoice.client}</p><p className="text-sm text-gray-600">{emailInvoice.customer_email || emailInvoice.email}</p></div>
                                </div>
                            </div>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Subject</label>
                                <input type="text" value={`Invoice ${emailInvoice.invoice_number} from CAPWIS Auto Parts`} className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50" disabled />
                            </div>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Message (Optional)</label>
                                <textarea value={customMessage} onChange={(e) => setCustomMessage(e.target.value)} rows="8" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-200">
                                <h3 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                    Invoice Preview
                                </h3>
                                <div className="bg-white rounded-lg p-4 text-sm">
                                    <div className="flex justify-between mb-2"><span className="text-gray-600">Invoice ID:</span><span className="font-medium">{emailInvoice.invoice_number}</span></div>
                                    <div className="flex justify-between mb-2"><span className="text-gray-600">Amount:</span><span className="font-medium text-green-600">${emailInvoice.total_amount?.toLocaleString()}</span></div>
                                    <div className="flex justify-between mb-2"><span className="text-gray-600">Due Date:</span><span className="font-medium">{emailInvoice.due_date}</span></div>
                                    <div className="flex justify-between"><span className="text-gray-600">Status:</span><span className={`px-2 py-0.5 rounded text-xs ${getStatusBadge(emailInvoice.status)}`}>{emailInvoice.status?.toUpperCase()}</span></div>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3">
                                <button onClick={() => setShowEmailModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
                                <button onClick={sendInvoiceEmail} disabled={emailSending} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center gap-2">
                                    {emailSending ? (
                                        <><svg className="animate-spin w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Sending...</>
                                    ) : (
                                        <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg> Send Invoice</>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Invoices Table - Shows DATA FROM DATABASE */}
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-800">
                        Invoice Management 
                        <span className="ml-2 text-sm text-gray-500">
                            (Data from MySQL Database)
                        </span>
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-600">Invoice ID</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-600">Client</th>
                                <th className="px-6 py-3 text-right text-sm font-medium text-gray-600">Amount</th>
                                <th className="px-6 py-3 text-left text-sm font-medium text-gray-600">Due Date</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-600">Status</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-600">Items</th>
                                <th className="px-6 py-3 text-center text-sm font-medium text-gray-600">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="text-center py-8 text-gray-500">
                                        No invoices found in database. Click "New Invoice" to add one.
                                    </td>
                                </tr>
                            ) : (
                                invoices.map(invoice => (
                                    <tr key={invoice.invoice_id} className="border-b hover:bg-gray-50 transition">
                                        <td className="px-6 py-3 font-medium text-blue-600">{invoice.invoice_number}</td>
                                        <td className="px-6 py-3">{invoice.customer_name}</td>
                                        <td className="px-6 py-3 text-right font-semibold">${(invoice.total_amount || 0).toLocaleString()}</td>
                                        <td className="px-6 py-3">{invoice.due_date}</td>
                                        <td className="px-6 py-3 text-center">
                                            <span className={`px-2 py-1 rounded text-sm font-medium ${getStatusBadge(invoice.status)}`}>
                                                {invoice.status?.toUpperCase()}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-center">{invoice.items?.length || 0}</td>
                                        <td className="px-6 py-3 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => setSelectedInvoice(invoice)} className="text-blue-600 hover:text-blue-800 text-sm font-medium flex items-center gap-1" title="View Details">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                                                    View
                                                </button>
                                                <button onClick={() => openEmailModal(invoice)} className="text-green-600 hover:text-green-800 text-sm font-medium flex items-center gap-1" title="Send Email">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                                    Send
                                                </button>
                                                <button onClick={() => handleDeleteInvoice(invoice.invoice_id)} className="text-red-600 hover:text-red-800 text-sm font-medium flex items-center gap-1" title="Delete">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Invoice Details Modal */}
            {selectedInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-gray-800">Invoice Details</h2>
                            <button onClick={() => setSelectedInvoice(null)} className="text-gray-400 hover:text-gray-600">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                        <div className="space-y-3">
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Invoice ID:</span><span>{selectedInvoice.invoice_number}</span></div>
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Client:</span><span>{selectedInvoice.customer_name}</span></div>
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Email:</span><span>{selectedInvoice.customer_email || 'N/A'}</span></div>
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Amount:</span><span className="text-green-600 font-bold">${selectedInvoice.total_amount?.toLocaleString()}</span></div>
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Due Date:</span><span>{selectedInvoice.due_date}</span></div>
                            <div className="flex justify-between py-2 border-b"><span className="font-medium">Status:</span><span className={`px-2 py-1 rounded text-sm ${getStatusBadge(selectedInvoice.status)}`}>{selectedInvoice.status?.toUpperCase()}</span></div>
                        </div>
                        <div className="mt-6 flex gap-3">
                            <button onClick={() => setSelectedInvoice(null)} className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300">Close</button>
                            <button onClick={() => { openEmailModal(selectedInvoice); setSelectedInvoice(null); }} className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Send Invoice
                            </button>
                            {selectedInvoice.status !== 'paid' && (
                                <button onClick={() => { alert(`Processing payment for ${selectedInvoice.invoice_number}`); }} className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Pay Now</button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Invoice