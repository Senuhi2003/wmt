import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api/payments';

const paymentService = {
    createPayment: async (paymentData) => {
        try {
            const response = await axios.post(API_BASE_URL, paymentData);
            return response.data;
        } catch (error) {
            throw error.response?.data || error.message;
        }
    },

    getPayments: async () => {
        try {
            const response = await axios.get(API_BASE_URL);
            return response.data;
        } catch (error) {
            throw error.response?.data || error.message;
        }
    },

    updatePaymentStatus: async (id, status, verified_by) => {
        try {
            const response = await axios.put(`${API_BASE_URL}/${id}`, {
                status,
                verified_by
            });
            return response.data;
        } catch (error) {
            throw error.response?.data || error.message;
        }
    }
};

export default paymentService;