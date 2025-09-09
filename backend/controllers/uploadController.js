const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');

class UploadController {
    constructor() {
        this.currentUser = null;
        this.maxFileSize = 5 * 1024 * 1024; // 5MB for localStorage
        this.maxStorageSize = 4 * 1024 * 1024; // 4MB limit for localStorage
        this.allowedTypes = {
            image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
            document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
            video: ['video/mp4', 'video/webm', 'video/ogg'],
            audio: ['audio/mp3', 'audio/wav', 'audio/ogg', 'audio/mpeg']
        };
        this.loadCurrentUser();
    }

    loadCurrentUser() {
        try {
            this.currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        } catch (error) {
            console.error('Failed to load current user:', error);
            this.currentUser = null;
        }
    }

    checkStorageSpace() {
        try {
            let totalSize = 0;
            for (let key in localStorage) {
                if (localStorage.hasOwnProperty(key)) {
                    totalSize += (localStorage[key] || '').length;
                }
            }
            
            return {
                used: totalSize,
                available: Math.max(0, this.maxStorageSize - totalSize),
                percentage: Math.min(100, (totalSize / this.maxStorageSize) * 100)
            };
        } catch (error) {
            console.error('Error checking storage space:', error);
            return { used: 0, available: this.maxStorageSize, percentage: 0 };
        }
    }

    validateFile(file, type = 'image') {
        const errors = [];
        const warnings = [];

        if (!file || !(file instanceof File)) {
            errors.push('Valid file is required');
            return { isValid: false, errors, warnings };
        }

        // Check file size
        if (file.size > this.maxFileSize) {
            errors.push(`File size must be less than ${Math.round(this.maxFileSize / 1024 / 1024)}MB`);
        }

        if (file.size === 0) {
            errors.push('File appears to be empty');
        }

        // Check storage space
        const storage = this.checkStorageSpace();
        const estimatedBase64Size = Math.ceil((file.size * 4) / 3); // Base64 is ~33% larger
        
        if (estimatedBase64Size > storage.available) {
            errors.push('Insufficient storage space. Please delete some files first.');
        }

        // Check file type
        if (this.allowedTypes[type] && !this.allowedTypes[type].includes(file.type)) {
            errors.push(`Invalid file type. Allowed types: ${this.allowedTypes[type].join(', ')}`);
        }

        // File name validation
        if (file.name.length > 255) {
            errors.push('File name is too long (max 255 characters)');
        }

        // Storage warnings
        if (storage.percentage > 80) {
            warnings.push('Storage is getting full (over 80% used)');
        }

        if (storage.percentage > 90) {
            warnings.push('Storage is critically full (over 90% used)');
        }

        return {
            isValid: errors.length === 0,
            errors: errors,
            warnings: warnings
        };
    }

    async uploadFile(file, options = {}) {
        if (!this.currentUser) {
            throw new Error('Authentication required');
        }

        const validation = this.validateFile(file, options.type);
        if (!validation.isValid) {
            throw new Error(validation.errors.join(', '));
        }

        try {
            // Process and compress file if needed
            const processedFile = await this.processFile(file);
            const base64Data = await this.fileToBase64(processedFile);
            
            const uploadedFile = {
                id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: file.name,
                originalName: file.name,
                type: file.type,
                size: processedFile.size,
                originalSize: file.size,
                data: base64Data,
                uploadedAt: new Date().toISOString(),
                uploadedBy: this.currentUser.id,
                category: options.category || 'general',
                description: (options.description || '').toString().trim(),
                isPublic: Boolean(options.isPublic),
                compressed: processedFile.size !== file.size
            };

            // Save to user's uploads
            const storageKey = `uploads_${this.currentUser.id}`;
            let userUploads = [];
            
            try {
                userUploads = JSON.parse(localStorage.getItem(storageKey) || '[]');
                if (!Array.isArray(userUploads)) {
                    userUploads = [];
                }
            } catch (error) {
                console.warn('Failed to load existing uploads, starting fresh:', error);
                userUploads = [];
            }

            userUploads.push(uploadedFile);
            
            try {
                localStorage.setItem(storageKey, JSON.stringify(userUploads));
            } catch (storageError) {
                if (storageError.name === 'QuotaExceededError') {
                    throw new Error('Storage quota exceeded. Please delete some files and try again.');
                }
                throw new Error('Storage error: Unable to save file');
            }

            return {
                success: true,
                file: {
                    id: uploadedFile.id,
                    name: uploadedFile.name,
                    type: uploadedFile.type,
                    size: uploadedFile.size,
                    uploadedAt: uploadedFile.uploadedAt,
                    category: uploadedFile.category,
                    compressed: uploadedFile.compressed
                },
                url: base64Data,
                warnings: validation.warnings
            };
        } catch (error) {
            console.error('Upload error:', error);
            throw new Error(`Upload failed: ${error.message}`);
        }
    }

    async processFile(file) {
        if (!file || !(file instanceof File)) {
            throw new Error('Invalid file');
        }

        if (!file.type.startsWith('image/')) {
            return file;
        }

        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            const timeout = setTimeout(() => {
                reject(new Error('Image processing timeout'));
            }, 10000); // 10 second timeout
            
            img.onload = () => {
                clearTimeout(timeout);
                try {
                    // Calculate new dimensions (max 1200px width/height)
                    const maxDimension = 1200;
                    let { width, height } = img;
                    
                    if (width > maxDimension || height > maxDimension) {
                        const ratio = Math.min(maxDimension / width, maxDimension / height);
                        width *= ratio;
                        height *= ratio;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    
                    // Draw and compress
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    canvas.toBlob((blob) => {
                        if (blob) {
                            resolve(new File([blob], file.name, { type: file.type }));
                        } else {
                            resolve(file); // Fallback to original file
                        }
                    }, file.type, 0.8); // 80% quality
                } catch (error) {
                    console.warn('Image processing failed, using original:', error);
                    resolve(file);
                }
            };
            
            img.onerror = () => {
                clearTimeout(timeout);
                console.warn('Image load failed, using original file');
                resolve(file); // Fallback to original file
            };
            
            try {
                img.src = URL.createObjectURL(file);
            } catch (error) {
                clearTimeout(timeout);
                console.warn('Failed to create object URL, using original:', error);
                resolve(file);
            }
        });
    }

    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            if (!file || !(file instanceof File)) {
                reject(new Error('Invalid file'));
                return;
            }

            const reader = new FileReader();
            
            const timeout = setTimeout(() => {
                reader.abort();
                reject(new Error('File read timeout'));
            }, 30000); // 30 second timeout
            
            reader.readAsDataURL(file);
            
            reader.onload = () => {
                clearTimeout(timeout);
                if (reader.result && typeof reader.result === 'string') {
                    resolve(reader.result);
                } else {
                    reject(new Error('Failed to read file as base64'));
                }
            };
            
            reader.onerror = (error) => {
                clearTimeout(timeout);
                reject(new Error(`File read error: ${error.message || 'Unknown error'}`));
            };
        });
    }

    async getUserUploads(filters = {}) {
        if (!this.currentUser) {
            throw new Error('Authentication required');
        }

        const storageKey = `uploads_${this.currentUser.id}`;
        let userUploads = [];
        
        try {
            userUploads = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (!Array.isArray(userUploads)) {
                userUploads = [];
            }
        } catch (error) {
            console.error('Failed to load user uploads:', error);
            userUploads = [];
        }

        let filteredUploads = [...userUploads];

        // Apply filters
        if (filters.category && filters.category !== 'all') {
            filteredUploads = filteredUploads.filter(file => 
                file.category === filters.category
            );
        }

        if (filters.type && filters.type !== 'all') {
            filteredUploads = filteredUploads.filter(file => 
                file.type && file.type.startsWith(filters.type)
            );
        }

        if (filters.search && typeof filters.search === 'string') {
            const searchTerm = filters.search.toLowerCase().trim();
            if (searchTerm) {
                filteredUploads = filteredUploads.filter(file =>
                    (file.name && file.name.toLowerCase().includes(searchTerm)) ||
                    (file.description && file.description.toLowerCase().includes(searchTerm))
                );
            }
        }

        // Sort by upload date (newest first)
        filteredUploads.sort((a, b) => {
            const dateA = new Date(a.uploadedAt || 0);
            const dateB = new Date(b.uploadedAt || 0);
            return dateB - dateA;
        });

        return {
            success: true,
            files: filteredUploads.map(file => ({
                ...file,
                data: undefined // Don't return base64 data in list view
            })),
            totalSize: filteredUploads.reduce((sum, file) => sum + (file.size || 0), 0),
            count: filteredUploads.length
        };
    }

    async deleteFile(fileId) {
        if (!this.currentUser) {
            throw new Error('Authentication required');
        }

        if (!fileId || typeof fileId !== 'string') {
            throw new Error('Valid file ID is required');
        }

        const storageKey = `uploads_${this.currentUser.id}`;
        let userUploads = [];
        
        try {
            userUploads = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (!Array.isArray(userUploads)) {
                userUploads = [];
            }
        } catch (error) {
            throw new Error('Failed to load user uploads');
        }

        const fileIndex = userUploads.findIndex(file => file.id === fileId);

        if (fileIndex === -1) {
            throw new Error('File not found');
        }

        const deletedFile = userUploads[fileIndex];
        userUploads.splice(fileIndex, 1);
        
        try {
            localStorage.setItem(storageKey, JSON.stringify(userUploads));
        } catch (error) {
            throw new Error('Failed to update file list after deletion');
        }

        return {
            success: true,
            message: 'File deleted successfully',
            deletedFile: {
                id: deletedFile.id,
                name: deletedFile.name,
                size: deletedFile.size
            }
        };
    }

    async getFileById(fileId) {
        if (!this.currentUser) {
            throw new Error('Authentication required');
        }

        if (!fileId || typeof fileId !== 'string') {
            throw new Error('Valid file ID is required');
        }

        const storageKey = `uploads_${this.currentUser.id}`;
        let userUploads = [];
        
        try {
            userUploads = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (!Array.isArray(userUploads)) {
                userUploads = [];
            }
        } catch (error) {
            throw new Error('Failed to load user uploads');
        }

        const file = userUploads.find(f => f.id === fileId);
        if (!file) {
            throw new Error('File not found');
        }

        return {
            success: true,
            file
        };
    }
}