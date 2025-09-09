// src/routes/applications.js
const express = require('express');
const { body, param, query } = require('express-validator');

const {
  submitApplication,
  getMyApplications,
  getApplicationById,
  updateApplicationStatus,
  scheduleInterview,
  withdrawApplication,
  getJobApplications,
  rateApplication,
  getApplicationStats
} = require('../controllers/applicationController');
const auth = require('../middleware/auth');
const { workerOnly, employerOnly } = require('../middleware/validation');
const upload = require('../middleware/upload');

const router = express.Router();

// @route   POST /api/applications
// @desc    Submit job application
// @access  Private (Worker only)
router.post('/', [
  auth,
  workerOnly,
  // upload.fields([
  //   { name: 'resume', maxCount: 1 },
  //   { name: 'portfolio', maxCount: 1 }
  // ]),
  body('jobId')
    .isMongoId()
    .withMessage('Invalid job ID'),
  body('coverLetter')
    .trim()
    .notEmpty()
    .isLength({ min: 50, max: 2000 })
    .withMessage('Cover letter must be between 50 and 2000 characters'),
  body('expectedSalary')
    .optional()
    .isNumeric()
    .withMessage('Expected salary must be a number')
], submitApplication);

// @route   GET /api/applications
// @desc    Get applications for current user (with filters)
// @access  Private
router.get('/', [
  auth,
  query('status')
    .optional()
    .isIn(['pending', 'interview', 'hired', 'rejected', 'withdrawn'])
    .withMessage('Invalid status filter'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
], getMyApplications);

// @route   GET /api/applications/stats
// @desc    Get application statistics for current user
// @access  Private
router.get('/stats', auth, getApplicationStats);

// @route   GET /api/applications/:id
// @desc    Get single application by ID
// @access  Private
router.get('/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid application ID')
], getApplicationById);

// @route   PUT /api/applications/:id/status
// @desc    Update application status
// @access  Private (Employer only)
router.put('/:id/status', [
  auth,
  employerOnly,
  param('id').isMongoId().withMessage('Invalid application ID'),
  body('status')
    .isIn(['pending', 'interview', 'hired', 'rejected'])
    .withMessage('Invalid application status'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes must be less than 1000 characters'),
  body('rejectionReason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Rejection reason must be less than 500 characters'),
  body('salary')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Salary must be less than 100 characters')
], updateApplicationStatus);

// @route   POST /api/applications/:id/interview
// @desc    Schedule interview
// @access  Private (Employer only)
router.post('/:id/interview', [
  auth,
  employerOnly,
  param('id').isMongoId().withMessage('Invalid application ID'),
  body('interviewDate')
    .isISO8601()
    .withMessage('Invalid date format'),
  body('interviewTime')
    .notEmpty()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Time must be in HH:MM format'),
  body('interviewLocation')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Location must be less than 200 characters'),
  body('interviewNotes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must be less than 500 characters')
], scheduleInterview);

// @route   PATCH /api/applications/:id/withdraw
// @desc    Withdraw application
// @access  Private (Worker only)
router.patch('/:id/withdraw', [
  auth,
  workerOnly,
  param('id').isMongoId().withMessage('Invalid application ID'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Withdrawal reason must be less than 500 characters')
], withdrawApplication);

// @route   GET /api/applications/job/:jobId
// @desc    Get applications for a specific job
// @access  Private (Employer only)
router.get('/job/:jobId', [
  auth,
  employerOnly,
  param('jobId').isMongoId().withMessage('Invalid job ID'),
  query('status')
    .optional()
    .isIn(['pending', 'interview', 'hired', 'rejected', 'withdrawn'])
    .withMessage('Invalid status filter'),
  query('sortBy')
    .optional()
    .isIn(['appliedDate', 'status', 'applicantName'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
], getJobApplications);

// @route   POST /api/applications/:id/rate
// @desc    Rate applicant/employer after job completion
// @access  Private
router.post('/:id/rate', [
  auth,
  param('id').isMongoId().withMessage('Invalid application ID'),
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Comment must be less than 500 characters'),
  body('skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),
  body('communication')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Communication rating must be between 1 and 5'),
  body('timeliness')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Timeliness rating must be between 1 and 5')
], rateApplication);

module.exports = router;