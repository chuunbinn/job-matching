const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');

// Main Application Controller
class AppController {
    constructor() {
        this.authController = new AuthController();
        this.jobController = new JobController();
        this.applicationController = new ApplicationController();
        this.messageController = new MessageController();
        this.userController = new UserController();
        this.uploadController = new UploadController();
        this.socketManager = new SocketManager();
        
        this.currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        
        // Initialize socket if user is logged in
        if (this.currentUser) {
            this.socketManager.init(this.currentUser);
        }
    }

    // Authentication methods
    async register(userData) {
        try {
            const result = await this.authController.register(userData);
            this.currentUser = result.user;
            this.socketManager.init(this.currentUser);
            return result;
        } catch (error) {
            throw error;
        }
    }

    async login(email, password) {
        try {
            const result = await this.authController.login(email, password);
            this.currentUser = result.user;
            this.socketManager.init(this.currentUser);
            return result;
        } catch (error) {
            throw error;
        }
    }

    logout() {
        const result = this.authController.logout();
        this.currentUser = null;
        this.socketManager.disconnect();
        return result;
    }

    // Job methods
    async createJob(jobData) {
        return await this.jobController.createJob(jobData, this.currentUser);
    }

    async getJobs(filters = {}) {
        return await this.jobController.getJobs(filters);
    }

    async getJobById(id) {
        return await this.jobController.getJobById(id);
    }

    async updateJob(id, updates) {
        return await this.jobController.updateJob(id, updates, this.currentUser);
    }

    async deleteJob(id) {
        return await this.jobController.deleteJob(id, this.currentUser);
    }

    async getMyJobs(filters = {}) {
        return await this.jobController.getMyJobs(this.currentUser, filters);
    }

    // Application methods
    async submitApplication(applicationData) {
        return await this.applicationController.submitApplication(applicationData, this.currentUser);
    }

    async getMyApplications(filters = {}) {
        return await this.applicationController.getMyApplications(this.currentUser, filters);
    }

    async updateApplicationStatus(id, updates) {
        return await this.applicationController.updateApplicationStatus(id, updates, this.currentUser);
    }

    async scheduleInterview(id, interviewData) {
        return await this.applicationController.scheduleInterview(id, interviewData, this.currentUser);
    }

    // Message methods
    async sendMessage(messageData) {
        const result = await this.messageController.sendMessage(messageData, this.currentUser);
        
        // Send via socket if connected
        if (this.socketManager.isConnected) {
            try {
                this.socketManager.sendMessage(messageData);
            } catch (socketError) {
                console.warn('Failed to send message via socket:', socketError);
            }
        }
        
        return result;
    }

    async getConversations() {
        return await this.messageController.getConversations(this.currentUser);
    }

    async getMessages(conversationId, filters = {}) {
        return await this.messageController.getMessages(conversationId, this.currentUser, filters);
    }

    // User methods
    async getProfile() {
        return await this.userController.getProfile(this.currentUser);
    }

    async updateProfile(updates) {
        const result = await this.userController.updateProfile(updates, this.currentUser);
        this.currentUser = result.user; // Update current user reference
        return result;
    }

    async uploadProfilePicture(file) {
        const result = await this.userController.uploadProfilePicture(file, this.currentUser);
        // Update current user with new profile picture
        this.currentUser.profilePicture = result.profilePicture;
        return result;
    }

    // File upload methods
    async uploadFile(file, options = {}) {
        this.uploadController.currentUser = this.currentUser;
        return await this.uploadController.uploadFile(file, options);
    }

    async getUserUploads(filters = {}) {
        this.uploadController.currentUser = this.currentUser;
        return await this.uploadController.getUserUploads(filters);
    }

    // Socket methods
    onSocketEvent(event, handler) {
        this.socketManager.on(event, handler);
    }

    offSocketEvent(event, handler) {
        this.socketManager.off(event, handler);
    }

    // Utility methods
    isAuthenticated() {
        return this.currentUser !== null;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    hasRole(role) {
        return this.currentUser && this.currentUser.role === role;
    }

    // Error handling
    handleError(error, context = 'Unknown') {
        console.error(`Error in ${context}:`, error);
        
        // Log error for debugging
        const errorLog = {
            context,
            message: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString(),
            userId: this.currentUser ? this.currentUser.id : null
        };
        
        // Store error logs (optional)
        const errorLogs = JSON.parse(localStorage.getItem('errorLogs') || '[]');
        errorLogs.push(errorLog);
        
        // Keep only last 100 errors
        if (errorLogs.length > 100) {
            errorLogs.splice(0, errorLogs.length - 100);
        }
        
        localStorage.setItem('errorLogs', JSON.stringify(errorLogs));
        
        return {
            success: false,
            message: error.message,
            context
        };
    }
}