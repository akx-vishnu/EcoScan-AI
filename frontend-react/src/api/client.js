import axios from 'axios';

const api = axios.create({
    baseURL: '',
    withCredentials: true,  // Ensures cookies are sent
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.code === 'NETWORK_ERROR') {
            throw new Error('Network error: Unable to connect to server. Please check if the backend is running.');
        }
        throw error;
    }
);

export const checkAuthStatus = async () => {
    try {
        const response = await api.get('/api/profile');
        return true;
    } catch (error) {
        return false;
    }
};


export const loginUser = async (username, password) => {
    try {
        const response = await api.post('/api/login', { username, password }, {
            headers: { 'Content-Type': 'application/json' }
        });
        return response.data;
    } catch (error) {
        return {
            success: false,
            message: error.response?.data?.message || error.message || 'Network error occurred'
        };
    }
};

export const signupUser = async (username, email, password) => {
    try {
        const response = await api.post('/api/signup', { username, email, password }, {
            headers: { 'Content-Type': 'application/json' }
        });
        return response.data;
    } catch (error) {
        let message = error.response?.data?.message || error.message || 'Network error occurred';

        // Append validation details if available
        if (error.response?.data?.errors) {
            const details = Object.entries(error.response.data.errors)
                .map(([field, msgs]) => `${field}: ${msgs.join(', ')}`)
                .join(' | ');
            message += `: ${details}`;
        }

        return {
            success: false,
            message: message
        };
    }
};

export const logoutUser = async () => {
    try {
        await api.post('/api/logout');
        return true;
    } catch (error) {
        return false;
    }
};

export const scanProduct = async (imageFile) => {
    try {
        const formData = new FormData();
        formData.append('product_image', imageFile);

        // 1. Submit Scan Job
        const response = await api.post('/api/scan', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            }
        });

        // Status 202 means Accepted/Async
        if (response.status === 202 && response.data.task_id) {
            const taskId = response.data.task_id;

            // 2. Poll for completion, riding out brief network errors
            const deadline = Date.now() + 5 * 60 * 1000;
            let errors = 0;
            while (Date.now() < deadline) {
                try {
                    const { data } = await api.get(`/api/tasks/${taskId}`);
                    errors = 0;
                    if (data.data.status === 'COMPLETED') return { success: true, data: data.data.result };
                    if (data.data.status === 'FAILED') {
                        return { success: false, message: data.data.error || 'Scan analysis failed' };
                    }
                } catch {
                    if (++errors >= 5) return { success: false, message: 'Lost connection to scan task' };
                }
                await new Promise((resolve) => setTimeout(resolve, 2000));
            }
            return { success: false, message: 'The scan is taking too long. Check History later.' };
        }

        // Fallback for immediate response (if logic changes back)
        return response.data;

    } catch (error) {
        if (error.response?.status === 401) {
            return { success: false, message: 'Please log in to scan products.' };
        }
        if (error.response?.data?.message) {
            return { success: false, message: error.response.data.message };
        }
        if (error.response?.status === 500) {
            return { success: false, message: 'Server error. Please try again later.' };
        }
        return { success: false, message: error.message || 'Scan processing failed.' };
    }
};

export const getProfile = async () => {
    try {
        const response = await api.get('/api/profile');
        return response.data;
    } catch (error) {
        return null;
    }
};

export const updateProfile = async (profileData) => {
    try {
        const response = await api.post('/api/profile', profileData, {
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.data;
    } catch (error) {
        let message = error.message || 'Update failed';

        // Append validation details if available
        if (error.response?.data?.errors) {
            const details = Object.entries(error.response.data.errors)
                .map(([field, msgs]) => `${field}: ${msgs.join(', ')}`)
                .join(' | ');
            message += `: ${details}`;
        } else if (error.response?.data?.message) {
            message = error.response.data.message;
        }

        return { success: false, message: message };
    }
};

export const chatWithAI = async (query, scanId) => {
    try {
        const response = await api.post('/api/chat', { query, scan_id: scanId }, {
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.data.response;
    } catch (error) {
        return error.response?.data?.message || "Sorry, I couldn't reach the AI.";
    }
};

export const getHistory = async () => {
    try {
        const response = await api.get('/api/history');
        return response.data;
    } catch (error) {
        return { success: false, data: [] };
    }
};

export const getScan = async (id) => {
    try {
        const response = await api.get(`/api/history/${id}`);
        return response.data;
    } catch (error) {
        return { success: false, message: error.response?.data?.message || 'Could not load this result' };
    }
};

export const clearHistory = async () => {
    try {
        const response = await api.post('/api/history/clear');
        return response.data;
    } catch (error) {
        return { success: false, message: 'Failed to clear history' };
    }
};