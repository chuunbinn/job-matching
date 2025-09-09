const User = require('../models/User');
const Otp = require('../models/Otp');
const Wallet = require('../models/Wallet');
const jwt = require('jsonwebtoken');
const bcryptjs = require('bcryptjs');
const { validationResult } = require('express-validator');

const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, { 
        expiresIn: process.env.JWT_EXPIRE || '7d' 
    });
};

const generateRefreshToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET + '_refresh', { 
        expiresIn: '30d'
    });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation errors',
                errors: errors.array()
            });
        }

        const { name, email, password, role, company, companyName, phone, location, skills, experience, education, industry } = req.body;

        // Check if user exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User already exists with this email'
            });
        }

        // Create user data object
        const userData = {
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password,
            role
        };

        // Add role-specific fields
        if (role === 'employer') {
            userData.company = company || companyName || '';
            userData.companyName = company || companyName || '';
            if (industry) userData.industry = industry;
            if (location) userData.location = location;
        } else if (role === 'worker') {
            if (skills && Array.isArray(skills)) {
                userData.skills = skills.filter(skill => skill && skill.trim()).map(skill => skill.trim());
            }
            if (experience) userData.experience = experience;
            if (education) userData.education = education;
            if (location) userData.location = location;
        }

        if (phone) userData.phone = phone;

        // Create user
        const user = new User(userData);
        const wallet = await Wallet.create({ user: user._id, balance: 0 });
        user.wallet = wallet._id;
        await user.save();

        // Generate tokens
        const token = generateToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        // Remove password from response
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(201).json({
            success: true,
            message: 'Registration successful',
            user: userResponse,
            token,
            refreshToken
        });

    } catch (error) {
        console.error('Registration error:', error);
        
        // Handle duplicate key error
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Email already exists'
            });
        }

        // Handle validation errors
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors
            });
        }

        res.status(500).json({
            success: false,
            message: 'Registration failed. Please try again.'
        });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation errors',
                errors: errors.array()
            });
        }

        const { email, password } = req.body;

        // Find user and include password for comparison
        const user = await User.findOne({ email: email }).select('+password');
        
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Check if account is active
        if (!user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Account is deactivated. Please contact support.'
            });
        }

        // Validate password
        const isPasswordValid = await user.comparePassword(password);
        console.log("testing")
        console.log(isPasswordValid)
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Update last login
        user.lastLogin = new Date();
        user.lastActivity = new Date();
        await user.save();

        // Generate tokens
        const token = generateToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        // Remove password from response
        const userResponse = user.toObject();
        delete userResponse.password;

        res.json({
            success: true,
            message: 'Login successful',
            user: userResponse,
            token,
            refreshToken
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Login failed. Please try again.'
        });
    }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password');
        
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
        console.error('Get me error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch user data'
        });
    }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
    try {
        // In a production app, you'd typically blacklist the token here
        // For now, we'll just return success
        res.json({
            success: true,
            message: 'Logged out successfully'
        });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({
            success: false,
            message: 'Logout failed'
        });
    }
};

// @desc    Check if email exists
// @route   POST /api/auth/check-email
// @access  Public
const checkEmailExists = async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email is required'
            });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        
        res.json({
            success: true,
            exists: !!user
        });
    } catch (error) {
        console.error('Check email error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to check email'
        });
    }
};

// @desc    Generate otp
// @route   POST /api/auth/generate-otp
// @access  Public
const generateOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Don’t reveal if user exists
      return res.json({
        success: true,
        message: "If an account exists, OTP will be sent"
      });
    }

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP (valid for 5 min)
    await Otp.findOneAndUpdate(
      { email, purpose: "resetPassword" }, // match existing record
      {
        otp: otpCode,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000)
      },
      { upsert: true, new: true } // if not exist, create; if exist, update
    );

    // TODO: send email via nodemailer
    console.log(`OTP for ${email}: ${otpCode}`);

    res.json({
      success: true,
      otp: otpCode,
      message: "OTP sent to email"
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// @desc    Generate otp for registration
// @route   POST /api/auth/generate-otp-for-registration
// @access  Public
const generateOtpForRegistration = async (req, res) => {
  try {
    const { email } = req.body;
    
    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP (valid for 5 min)
    await Otp.findOneAndUpdate(
      { email, purpose: "register" }, // match existing record
      {
        otp: otpCode,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000)
      },
      { upsert: true, new: true } // if not exist, create; if exist, update
    );

    // TODO: send email via nodemailer
    console.log(`OTP for ${email}: ${otpCode}`);

    res.json({
      success: true,
      otp: otpCode,
      message: "OTP sent to email"
    });
  } catch (err) {
    console.error("Register email verification error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


// const forgotPassword = async (req, res) => {
//     try {
//         const { email } = req.body;

//         const user = await User.findOne({ email: email.toLowerCase().trim() });
//         if (!user) {
//             // Don't reveal if email exists or not for security
//             return res.json({
//                 success: true,
//                 message: 'If an account with that email exists, you will receive a password reset email.'
//             });
//         }

//         // Generate temporary password (in production, use proper reset tokens)
//         const tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
        
//         // Hash the temporary password
//         const saltRounds = 12;
//         const hashedTempPassword = await bcryptjs.hash(tempPassword, saltRounds);
        
//         // Update user's password
//         user.password = hashedTempPassword;
//         await user.save();

//         // In production, send email instead of returning password
//         res.json({
//             success: true,
//             message: 'Temporary password generated',
//             tempPassword: tempPassword // Remove this in production!
//         });

//     } catch (error) {
//         console.error('Forgot password error:', error);
//         res.status(500).json({
//             success: false,
//             message: 'Failed to process password reset'
//         });
//     }
// };

const verifyEmailRegistration = async (req, res) => {
  try {
    const { email, otp } = req.body;

    console.log(email, otp)
    const record = await Otp.findOne({ email: email, otp: otp, purpose: "register" });
    console.log(record)
    if (!record) return res.status(400).json({ success: false, message: "Invalid OTP" });
    if (record.expiresAt < new Date()) return res.status(400).json({ success: false, message: "OTP expired" });

    // Delete OTP after use
    await Otp.deleteMany({ email, purpose: "register" });

    res.json({ success: true, message: "Email verification successful" });
  } catch (err) {
    console.error("Verify OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const verifyResetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const record = await Otp.findOne({ email: email, otp: otp, purpose: "resetPassword" });
    if (!record) return res.status(400).json({ success: false, message: "Invalid OTP" });
    if (record.expiresAt < new Date()) return res.status(400).json({ success: false, message: "OTP expired" });
        
    // Hash the temporary password
    const saltRounds = 12;
    const hashedNewPassword = await bcryptjs.hash(newPassword, saltRounds);

    // Update user password
    await User.findOneAndUpdate({ email }, { password: hashedNewPassword });

    // Delete OTP after use
    await Otp.deleteMany({ email, purpose: "resetPassword" });

    res.json({ success: true, message: "Password reset successful" });
  } catch (err) {
    console.error("Verify OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


// @desc    Refresh access token
// @route   POST /api/auth/refresh-token
// @access  Public
const refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(401).json({
                success: false,
                message: 'Refresh token is required'
            });
        }

        // Verify refresh token
        const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET + '_refresh');
        
        // Check if user exists
        const user = await User.findById(decoded.id).select('-password');
        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Invalid refresh token'
            });
        }

        // Generate new tokens
        const newToken = generateToken(user._id);
        const newRefreshToken = generateRefreshToken(user._id);

        res.json({
            success: true,
            token: newToken,
            refreshToken: newRefreshToken,
            user
        });

    } catch (error) {
        console.error('Refresh token error:', error);
        res.status(401).json({
            success: false,
            message: 'Invalid refresh token'
        });
    }
};

// @desc    Change password
// @route   POST /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user.id).select('+password');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Verify current password
        const isCurrentPasswordValid = await user.comparePassword(currentPassword);
        if (!isCurrentPasswordValid) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Update password
        user.password = newPassword;
        await user.save();

        res.json({
            success: true,
            message: 'Password changed successfully'
        });

    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to change password'
        });
    }
};

const verifyPassword = async (req, res) => {
    const userId = req.user.id;
    const { password } = req.body;

    const user = await User.findById(userId).select('+password');
    if (!user) return res.status(404).json({ message: "User not found" });

    const valid = await user.comparePassword(password);
    if (!valid) return res.status(401).json({ message: "Invalid password" });

    res.json({ success: true });
};


module.exports = {
    register,
    login,
    getMe,
    logout,
    checkEmailExists,
    generateOtp,
    generateOtpForRegistration,
    refreshToken,
    changePassword,
    verifyEmailRegistration,
    verifyResetPassword,
    verifyPassword
};