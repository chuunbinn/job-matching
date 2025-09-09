const express = require('express');
const { body, param } = require('express-validator');

const {
  register,
  login,
  logout,
  getMe,
  refreshToken,
  changePassword,
  checkEmailExists,
  generateOtp,
  generateOtpForRegistration,
  verifyEmailRegistration,
  verifyResetPassword,
  verifyPassword
} = require('../controllers/authController');
const auth = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', [
  body('name')
    .notEmpty()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s'-]+$/)
    .withMessage('Name can only contain letters, spaces, apostrophes, and hyphens'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
    .withMessage('Password must contain uppercase, lowercase, number and special character'),
  body('role')
    .isIn(['worker', 'employer'])
    .withMessage('Role must be either worker or employer'),
  body('company')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Company name must be between 2 and 100 characters'),
  body('companyName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Company name must be between 2 and 100 characters'),
  body('phone')
    .optional()
    .matches(/^[\+]?[0-9\s\-\(\)]+$/)
    .withMessage('Please provide a valid phone number'),
  body('location')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Location must be between 2 and 100 characters'),
  body('skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),
  body('experience')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Experience must be less than 2000 characters'),
  body('education')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Education must be less than 1000 characters'),
  body('industry')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Industry must be less than 100 characters')
], register);

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
], login);

// @route   POST /api/auth/logout
// @desc    Logout user
// @access  Private
router.post('/logout', auth, logout);

// @route   POST /api/auth/refresh-token
// @desc    Refresh access token
// @access  Public
router.post('/refresh-token', [
  body('refreshToken')
    .notEmpty()
    .withMessage('Refresh token is required')
], refreshToken);

// @route   POST /api/auth/check-email
// @desc    Check if email exists
// @access  Public
router.post('/check-email', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email')
], checkEmailExists);

// @route   POST /api/auth/forgot-password
// @desc    Send password reset email
// @access  Public
router.post('/forgot-password', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email')
], generateOtp);

// @route   POST /api/auth/generate-otp
// @desc    Send password reset email
// @access  Public
router.post('/generate-otp', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email')
], generateOtpForRegistration);


// @route   POST /api/auth/change-password
// @desc    Change password
// @access  Private
router.post('/change-password', [
  auth,
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
    .withMessage('New password must contain uppercase, lowercase, number and special character')
], changePassword);

// @route   POST /api/auth/verify-email-verification
// @desc    Verify Otp
// @access  Private
router.post('/verify-email-verification', [
  body('email')
    .notEmpty()
    .withMessage('Please provide a valid email'),
  body('otp')
    .notEmpty()
    .withMessage('Please provide a valid otp code')
], verifyEmailRegistration);

// @route   GET /api/auth/verify-otp-forgot-password
// @desc    Verify Otp
// @access  Private
router.post('/verify-otp-forgot-password', [
  body('email')
    .notEmpty()
    .withMessage('Please provide a valid email'),
  body('otp')
    .notEmpty()
    .withMessage('Please provide a valid otp code'),
  body('newPassword')
    .notEmpty()
    .withMessage('Please provide a valid otp code')
], verifyResetPassword);

router.post('/verify-password', auth, [
  body('password')
    .notEmpty()
    .withMessage('Please provide a valid password')
], verifyPassword);

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', auth, getMe);

module.exports = router;