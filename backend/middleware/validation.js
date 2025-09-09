const { validationResult } = require('express-validator');
const sanitizeHtml = require('sanitize-html');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation errors',
            errors: errors.array()
        });
    }
    next();
};

// Role-based middleware
const workerOnly = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required'
        });
    }

    if (req.user.role !== 'worker') {
        return res.status(403).json({
            success: false,
            message: 'Access forbidden. Worker role required.'
        });
    }
    next();
};

const employerOnly = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required'
        });
    }

    if (req.user.role !== 'employer') {
        return res.status(403).json({
            success: false,
            message: 'Access forbidden. Employer role required.'
        });
    }
    next();
};

const adminOnly = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required'
        });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access forbidden. Admin role required.'
        });
    }
    next();
};

// Sanitization middleware
const sanitizeInput = (req, res, next) => {
    const fieldsToSanitize = [
        'name', 'title', 'description', 'bio', 'company', 'location',
        'content', 'comment', 'coverLetter', 'requirements'
    ];
    
    fieldsToSanitize.forEach(field => {
        if (req.body[field] && typeof req.body[field] === 'string') {
            req.body[field] = sanitizeHtml(req.body[field], {
                allowedTags: [],
                allowedAttributes: {},
                disallowedTagsMode: 'discard'
            }).trim();
        }
    });

    // Sanitize array fields
    const arrayFields = ['skills', 'benefits'];
    arrayFields.forEach(field => {
        if (req.body[field] && Array.isArray(req.body[field])) {
            req.body[field] = req.body[field].map(item => {
                if (typeof item === 'string') {
                    return sanitizeHtml(item, {
                        allowedTags: [],
                        allowedAttributes: {},
                        disallowedTagsMode: 'discard'
                    }).trim();
                }
                return item;
            }).filter(item => item && item.length > 0);
        }
    });
    
    next();
};

module.exports = {
    handleValidationErrors,
    sanitizeInput,
    workerOnly,
    employerOnly,
    adminOnly
};