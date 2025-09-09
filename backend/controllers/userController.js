const User = require('../models/User');
const { uploadToCloudinary } = require('../config/cloudinary');

// Get current user profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Calculate profile completion
    const requiredFields = user.role === 'employer' 
      ? ['name', 'email', 'company', 'phone', 'location']
      : ['name', 'email', 'phone', 'location', 'skills'];
      
    const completedFields = requiredFields.filter(field => {
      const value = user[field];
      return value && (Array.isArray(value) ? value.length > 0 : value.toString().trim().length > 0);
    });

    const profileCompletion = Math.round((completedFields.length / requiredFields.length) * 100);

    const userResponse = user.toObject();
    userResponse.profileCompletion = profileCompletion;

    res.json({
      success: true,
      user: userResponse
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user profile'
    });
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const updates = req.body;
    const userId = req.user._id;
    
    // Validate and sanitize updates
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
    
    // Handle validation errors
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
};

// Upload profile picture
const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No image file provided'
      });
    }

    // Upload to Cloudinary
    const result = await uploadToCloudinary(req.file.buffer, 'profile-pictures');

    // Update user profile picture
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        profilePicture: {
          public_id: result.public_id,
          url: result.secure_url
        },
        updatedAt: new Date()
      },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Profile picture uploaded successfully',
      profilePicture: user.profilePicture
    });

  } catch (error) {
    console.error('Upload profile picture error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload profile picture'
    });
  }
};

// Search users
const searchUsers = async (req, res) => {
  try {
    const { 
      q, 
      role, 
      location, 
      skills, 
      page = 1, 
      limit = 10,
      verified,
      minRating
    } = req.query;

    const skip = (page - 1) * limit;
    let query = { 
      isActive: true, 
      _id: { $ne: req.user._id } // Exclude current user
    };

    // Text search
    if (q && q.trim()) {
      const searchTerm = q.trim();
      query.$or = [
        { name: { $regex: searchTerm, $options: 'i' } },
        { company: { $regex: searchTerm, $options: 'i' } },
        { companyName: { $regex: searchTerm, $options: 'i' } },
        { bio: { $regex: searchTerm, $options: 'i' } }
      ];
    }

    // Role filter
    if (role && ['worker', 'employer'].includes(role)) {
      query.role = role;
    }

    // Location filter
    if (location && location.trim()) {
      query.location = { $regex: location.trim(), $options: 'i' };
    }

    // Skills filter (for workers)
    if (skills && skills.trim()) {
      const skillsArray = skills.split(',').map(skill => skill.trim());
      query.skills = { $in: skillsArray };
    }

    // Verified filter
    if (verified !== undefined) {
      query.isVerified = verified === 'true';
    }

    // Minimum rating filter
    if (minRating && !isNaN(minRating)) {
      query.averageRating = { $gte: parseFloat(minRating) };
    }

    const users = await User.find(query)
      .select('-password -email') // Remove sensitive data
      .sort({ updatedAt: -1, averageRating: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search users'
    });
  }
};

// Get user by ID (public profile)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id)
      .select('-password -email') // Remove sensitive data
      .populate('ratings.ratedBy', 'name role');

    if (!user || !user.isActive) {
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
    console.error('Get user by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user'
    });
  }
};

// Get public user profile
const getPublicProfile = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id)
      .select('name company companyName role location bio skills averageRating totalRatings isVerified profilePicture')
      .populate('ratings.ratedBy', 'name role');

    if (!user || !user.isActive) {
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
    console.error('Get public profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch public profile'
    });
  }
};

// Rate a user
const rateUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { rating, comment, applicationId } = req.body;

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot rate yourself'
      });
    }

    const targetUser = await User.findById(id);
    if (!targetUser || !targetUser.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if user has already rated this person
    const existingRatingIndex = targetUser.ratings.findIndex(
      r => r.ratedBy.toString() === req.user._id.toString()
    );

    const newRating = {
      ratedBy: req.user._id,
      raterName: req.user.name,
      raterRole: req.user.role,
      rating: parseInt(rating),
      comment: comment || '',
      applicationId: applicationId || null,
      createdAt: new Date()
    };

    if (existingRatingIndex > -1) {
      // Update existing rating
      targetUser.ratings[existingRatingIndex] = newRating;
    } else {
      // Add new rating
      targetUser.ratings.push(newRating);
    }

    // Recalculate average rating
    targetUser.calculateAverageRating();

    await targetUser.save();

    res.json({
      success: true,
      message: 'Rating submitted successfully',
      averageRating: targetUser.averageRating,
      totalRatings: targetUser.totalRatings
    });

  } catch (error) {
    console.error('Rate user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating'
    });
  }
};

// Get user ratings
const getUserRatings = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const user = await User.findById(id).select('ratings averageRating totalRatings');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Sort ratings by date (newest first) and paginate
    const sortedRatings = user.ratings
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(skip, skip + parseInt(limit));

    res.json({
      success: true,
      ratings: sortedRatings,
      averageRating: user.averageRating || 0,
      totalRatings: user.ratings.length,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: user.ratings.length,
        pages: Math.ceil(user.ratings.length / limit)
      }
    });

  } catch (error) {
    console.error('Get user ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ratings'
    });
  }
};

// Update user preferences
const updatePreferences = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const {
      emailNotifications,
      smsNotifications,
      jobAlerts,
      messageNotifications,
      marketingEmails
    } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        'preferences.emailNotifications': emailNotifications,
        'preferences.smsNotifications': smsNotifications,
        'preferences.jobAlerts': jobAlerts,
        'preferences.messageNotifications': messageNotifications,
        'preferences.marketingEmails': marketingEmails,
        updatedAt: new Date()
      },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Preferences updated successfully',
      preferences: user.preferences
    });

  } catch (error) {
    console.error('Update preferences error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update preferences'
    });
  }
};

// Update user skills
const updateSkills = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { skills } = req.body;

    // Validate and clean skills array
    const cleanedSkills = skills
      .filter(skill => skill && typeof skill === 'string' && skill.trim().length > 0)
      .map(skill => skill.trim())
      .slice(0, 20); // Limit to 20 skills

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { skills: cleanedSkills, updatedAt: new Date() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Skills updated successfully',
      skills: user.skills
    });

  } catch (error) {
    console.error('Update skills error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update skills'
    });
  }
};

// Update user experience
const updateExperience = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { experience } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { experience: experience, updatedAt: new Date() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Experience updated successfully',
      experience: user.experience
    });

  } catch (error) {
    console.error('Update experience error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update experience'
    });
  }
};

// Update user education
const updateEducation = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { education } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { education: education, updatedAt: new Date() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Education updated successfully',
      education: user.education
    });

  } catch (error) {
    console.error('Update education error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update education'
    });
  }
};

// Verify user (Admin only)
const verifyUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByIdAndUpdate(
      id,
      { isVerified: true, updatedAt: new Date() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User verified successfully',
      user
    });

  } catch (error) {
    console.error('Verify user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify user'
    });
  }
};

// Report user
const reportUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { reason, description } = req.body;

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot report yourself'
      });
    }

    // Here you would typically save the report to a reports collection
    // For now, we'll just return a success response
    
    res.json({
      success: true,
      message: 'User report submitted successfully'
    });

  } catch (error) {
    console.error('Report user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit report'
    });
  }
};

// Delete user account
const deleteAccount = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { password, reason } = req.body;

    // Verify password
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid password'
      });
    }

    // Deactivate account instead of deleting
    await User.findByIdAndUpdate(req.user._id, {
      isActive: false,
      deletedAt: new Date(),
      deletionReason: reason || 'User requested deletion'
    });

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });

  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account'
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  uploadProfilePicture,
  searchUsers,
  getUserById,
  getPublicProfile,
  rateUser,
  getUserRatings,
  updatePreferences,
  updateSkills,
  updateExperience,
  updateEducation,
  verifyUser,
  reportUser,
  deleteAccount
};