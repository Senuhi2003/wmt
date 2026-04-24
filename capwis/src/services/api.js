// src/services/api.js
const API_BASE_URL = 'http://localhost:5000/api';

// Get all invoices from database
export const fetchInvoices = async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`);
        const data = await response.json();
        return data.success ? data.data : [];
    } catch (error) {
        console.error('Error fetching invoices:', error);
        return [];
    }
};

// Get single invoice by ID
export const fetchInvoiceById = async (id) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}`);
        const data = await response.json();
        return data.success ? data.data : null;
    } catch (error) {
        console.error('Error fetching invoice:', error);
        return null;
    }
};

// Create new invoice
export const createInvoice = async (invoiceData) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(invoiceData)
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating invoice:', error);
        return { success: false, error: error.message };
    }
};

// Update invoice
export const updateInvoice = async (id, updateData) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(updateData)
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating invoice:', error);
        return { success: false, error: error.message };
    }
};

// Delete invoice
export const deleteInvoice = async (id) => {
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

// Send invoice email
export const sendInvoiceEmail = async (id, customMessage) => {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}/send-email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ custom_message: customMessage })
        });
        return await response.json();
    } catch (error) {
        console.error('Error sending email:', error);
        return { success: false, error: error.message };
    }
};