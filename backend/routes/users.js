const express = require('express');
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get('/profile', auth, async (req, res) => {
    try {
        const User = require('../models/User');
        const user = await User.findById(req.user._id).select('-password');
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user profile'
        });
    }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', [
    auth,
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Name must be between 2 and 50 characters'),
    body('phone')
        .optional()
        .matches(/^[\+]?[0-9\s\-\(\)]+$/)
        .withMessage('Please provide a valid phone number'),
    body('location')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Location must be between 2 and 100 characters'),
    body('bio')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Bio must be less than 1000 characters'),
    handleValidationErrors
], async (req, res) => {
    try {
        const User = require('../models/User');
        const updates = req.body;
        const userId = req.user._id;
        
        // Filter allowed updates
        const allowedFields = [
            'name', 'phone', 'location', 'bio', 'skills', 'experience', 'education', 
            'industry', 'company', 'companyName', 'website', 'description', 
            'companySize', 'founded'
        ];
        
        const filteredUpdates = {};
        Object.keys(updates).forEach(key => {
            if (allowedFields.includes(key)) {
                filteredUpdates[key] = updates[key];
            }
        });

        // Special handling for skills array
        if (filteredUpdates.skills && Array.isArray(filteredUpdates.skills)) {
            filteredUpdates.skills = filteredUpdates.skills
                .filter(skill => skill && typeof skill === 'string' && skill.trim().length > 0)
                .map(skill => skill.trim())
                .slice(0, 20); // Limit to 20 skills
        }

        // Update user
        const user = await User.findByIdAndUpdate(
            userId,
            { ...filteredUpdates, updatedAt: new Date() },
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            user
        });

    } catch (error) {
        console.error('Profile update error:', error);
        
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors
            });
        }

        res.status(400).json({
            success: false,
            message: error.message || 'Failed to update profile'
        });
    }
});

module.exports = router;