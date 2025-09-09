const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');

// Socket Manager (Frontend Version) - WebSocket Client
class SocketManager {
    constructor() {
        this.socket = null;
        this.currentUser = null;
        this.isConnected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        this.eventHandlers = new Map();
    }

    init(currentUser) {
        this.currentUser = currentUser;
        if (this.currentUser) {
            this.connect();
        }
    }

    connect() {
        if (!this.currentUser || this.isConnected) {
            return;
        }

        try {
            // In a real app, this would connect to actual WebSocket server
            // For demo purposes, we'll simulate socket events
            this.simulateConnection();
        } catch (error) {
            console.error('Socket connection error:', error);
            this.handleReconnect();
        }
    }

    simulateConnection() {
        // Simulate successful connection
        this.isConnected = true;
        this.reconnectAttempts = 0;
        
        console.log(`Socket connected for user: ${this.currentUser.name}`);
        this.emit('connected', { userId: this.currentUser.id });
        
        // Simulate periodic connection checks
        setInterval(() => {
            if (this.isConnected) {
                this.emit('heartbeat', { timestamp: new Date().toISOString() });
            }
        }, 30000); // Every 30 seconds
    }

    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event).push(handler);
    }

    off(event, handler) {
        if (this.eventHandlers.has(event)) {
            const handlers = this.eventHandlers.get(event);
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.eventHandlers.has(event)) {
            this.eventHandlers.get(event).forEach(handler => {
                try {
                    handler(data);
                } catch (error) {
                    console.error(`Error in event handler for ${event}:`, error);
                }
            });
        }
    }

    sendMessage(messageData) {
        if (!this.isConnected) {
            throw new Error('Socket not connected');
        }

        // Validate message data
        const { recipientId, content, conversationId } = messageData;
        if (!recipientId || !content || !conversationId) {
            throw new Error('Missing required message fields');
        }

        // In a real app, this would send to WebSocket server
        // For demo, we'll simulate message delivery
        setTimeout(() => {
            this.emit('message-sent', {
                messageId: `msg_${Date.now()}`,
                timestamp: new Date().toISOString(),
                delivered: true
            });

            // Simulate message received by recipient (for demo)
            setTimeout(() => {
                this.emit('message-received', {
                    senderId: this.currentUser.id,
                    senderName: this.currentUser.name,
                    content: content,
                    timestamp: new Date().toISOString(),
                    conversationId: conversationId
                });
            }, 1000);
        }, 100);

        return true;
    }

    joinConversation(conversationId) {
        if (!this.isConnected) {
            console.warn('Socket not connected, cannot join conversation');
            return;
        }

        // Simulate joining conversation
        console.log(`Joined conversation: ${conversationId}`);
        this.emit('conversation-joined', { conversationId });
    }

    leaveConversation(conversationId) {
        if (!this.isConnected) {
            return;
        }

        console.log(`Left conversation: ${conversationId}`);
        this.emit('conversation-left', { conversationId });
    }

    markAsRead(data) {
        if (!this.isConnected) {
            return;
        }

        // Simulate marking as read
        setTimeout(() => {
            this.emit('messages-read', {
                ...data,
                readBy: this.currentUser.id,
                readAt: new Date().toISOString()
            });
        }, 100);
    }

    updatePresence(status) {
        if (!this.isConnected) {
            return;
        }

        // Update user status
        const users = JSON.parse(localStorage.getItem('users') || '[]');
        const userIndex = users.findIndex(u => u.id === this.currentUser.id);
        if (userIndex > -1) {
            users[userIndex].status = status;
            users[userIndex].lastActivity = new Date().toISOString();
            localStorage.setItem('users', JSON.stringify(users));
        }

        this.emit('presence-updated', {
            userId: this.currentUser.id,
            status: status,
            lastSeen: new Date().toISOString()
        });
    }

    startTyping(conversationId, recipientId) {
        if (!this.isConnected) {
            return;
        }

        this.emit('user-typing', {
            userId: this.currentUser.id,
            userName: this.currentUser.name,
            conversationId: conversationId
        });
    }

    stopTyping(conversationId, recipientId) {
        if (!this.isConnected) {
            return;
        }

        this.emit('user-stopped-typing', {
            userId: this.currentUser.id,
            conversationId: conversationId
        });
    }

    handleReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('Max reconnection attempts reached');
            this.emit('connection-failed', { 
                message: 'Unable to establish connection after multiple attempts' 
            });
            return;
        }

        this.reconnectAttempts++;
        const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
        
        console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
        
        setTimeout(() => {
            this.connect();
        }, delay);
    }

    disconnect() {
        if (this.isConnected) {
            this.isConnected = false;
            this.emit('disconnected', { 
                userId: this.currentUser ? this.currentUser.id : null,
                timestamp: new Date().toISOString()
            });
            console.log('Socket disconnected');
        }
    }

    getConnectionStatus() {
        return {
            isConnected: this.isConnected,
            reconnectAttempts: this.reconnectAttempts,
            userId: this.currentUser ? this.currentUser.id : null
        };
    }
}