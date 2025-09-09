// js/config/api.js - Centralized API configuration
class APIConfig {
    constructor() {
        this.baseURL = 'http://localhost:5000//api';
        this.timeout = 10000; // 10 seconds
        this.token = localStorage.getItem('userToken');
    }

    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        return headers;
    }

    updateToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('userToken', token);
        } else {
            localStorage.removeItem('userToken');
        }
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: this.getHeaders(),
            ...options
        };

        // Add timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        try {
            config.signal = controller.signal;
            const response = await fetch(url, config);
            clearTimeout(timeoutId);

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || `HTTP error! status: ${response.status}`);
            }

            return data;
        } catch (error) {
            clearTimeout(timeoutId);
            
            if (error.name === 'AbortError') {
                throw new Error('Request timeout');
            }
            
            // Handle token expiration
            if (error.message.includes('Token expired') || error.message.includes('Invalid token')) {
                this.updateToken(null);
                localStorage.removeItem('currentUser');
                window.location.href = 'login.html';
                return;
            }

            throw error;
        }
    }

    // Convenience methods
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    // //async uploadFile(endpoint, formData) {
    //     const headers = {};
    //     if (this.token) {
    //         headers['Authorization'] = `Bearer ${this.token}`;
    //     }

    //     return this.request(endpoint, {
    //         method: 'POST',
    //         headers,
    //         body: formData
    //     });
    // }
}

// Create global API instance
const API = new APIConfig();

// Authentication methods
const AuthAPI = {
    login: (email, password) => API.post('/auth/login', { email, password }),
    register: (userData) => API.post('/auth/register', userData),
    logout: () => API.post('/auth/logout', {}),
    getMe: () => API.get('/auth/me'),
    checkEmail: (email) => API.post('/auth/check-email', { email }),
    forgotPassword: (email) => API.post('/auth/forgot-password', { email })
};

// User methods
const UserAPI = {
    getProfile: () => API.get('/users/profile'),
    updateProfile: (data) => API.put('/users/profile', data),
    uploadProfilePicture: (formData) => API.uploadFile('/users/profile/picture', formData),
    searchUsers: (params) => API.get(`/users/search?${new URLSearchParams(params)}`),
    getUserById: (id) => API.get(`/users/${id}`),
    rateUser: (id, data) => API.post(`/users/${id}/rate`, data)
};

// Job methods
const JobAPI = {
    getJobs: (params = {}) => API.get(`/jobs?${new URLSearchParams(params)}`),
    getJobById: (id) => API.get(`/jobs/${id}`),
    createJob: (data) => API.post('/jobs', data),
    updateJob: (id, data) => API.put(`/jobs/${id}`, data),
    deleteJob: (id) => API.delete(`/jobs/${id}`),
    getMyJobs: (params = {}) => API.get(`/jobs/my-jobs?${new URLSearchParams(params)}`),
    searchJobs: (params) => API.get(`/jobs/search?${new URLSearchParams(params)}`)
};

// Application methods
const ApplicationAPI = {
    submitApplication: (data) => API.post('/applications', data),
    getMyApplications: (params = {}) => API.get(`/applications?${new URLSearchParams(params)}`),
    getApplicationById: (id) => API.get(`/applications/${id}`),
    updateApplicationStatus: (id, data) => API.put(`/applications/${id}/status`, data),
    withdrawApplication: (id, reason) => API.put(`/applications/${id}/withdraw`, { reason }),
    getJobApplications: (jobId, params = {}) => API.get(`/applications/job/${jobId}?${new URLSearchParams(params)}`)
};

// Message methods
const MessageAPI = {
    sendMessage: (data) => API.post('/messages', data),
    getConversations: (params = {}) => API.get(`/messages/conversations?${new URLSearchParams(params)}`),
    getMessages: (conversationId, params = {}) => API.get(`/messages/${conversationId}?${new URLSearchParams(params)}`),
    markAsRead: (conversationId) => API.put(`/messages/${conversationId}/read`, {}),
    deleteMessage: (id) => API.delete(`/messages/${id}`),
    getUnreadCount: () => API.get('/messages/unread-count')
};

// Export for global use
window.API = API;
window.AuthAPI = AuthAPI;
window.UserAPI = UserAPI;
window.JobAPI = JobAPI;
window.ApplicationAPI = ApplicationAPI;
window.MessageAPI = MessageAPI;