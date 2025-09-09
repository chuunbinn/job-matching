// src/routes/jobs.js
const express = require('express');
const { body, param, query } = require('express-validator');

const {
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  getMyJobs,
  toggleJobStatus,
  getJobCategories,
  getJobStats,
  searchJobs,
  getFeaturedJobs
} = require('../controllers/jobController');
const auth = require('../middleware/auth');
const { employerOnly } = require('../middleware/validation');

const router = express.Router();

// @route   POST /api/jobs
// @desc    Create new job
// @access  Private (Employer only)
router.post('/', [
  auth,
  employerOnly,
  body('title')
    .trim()
    .notEmpty()
    .isLength({ min: 5, max: 100 })
    .withMessage('Job title must be between 5 and 100 characters'),
  body('description')
    .trim()
    .notEmpty()
    .isLength({ min: 100, max: 5000 })
    .withMessage('Job description must be between 100 and 5000 characters'),
  body('requirements')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Requirements must be less than 2000 characters'),
  body('category')
    .notEmpty()
    .isIn([
      'Technology', 'Marketing', 'Finance', 'Healthcare', 'Education',
      'Design', 'Sales', 'Operations', 'Human Resources', 'Customer Service',
      'Manufacturing', 'Construction', 'Transportation', 'Other'
    ])
    .withMessage('Invalid job category'),
  body('type')
    .isIn(['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship', 'Freelance', 'Remote'])
    .withMessage('Invalid job type'),
  body('location')
    .trim()
    .notEmpty()
    .isLength({ min: 2, max: 100 })
    .withMessage('Location must be between 2 and 100 characters'),
  body('experienceLevel')
    .isIn(['Entry Level', 'Mid Level', 'Senior Level', 'Executive', 'Any'])
    .withMessage('Invalid experience level'),
  body('salary')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Salary must be less than 50 characters'),
  body('benefits')
    .optional()
    .isArray()
    .withMessage('Benefits must be an array'),
  body('benefits.*')
    .optional()
    .isIn([
      'Health Insurance', 'Dental Insurance', 'Paid Time Off', 'Retirement Plan',
      'Flexible Hours', 'Remote Work', 'Professional Development', 'Gym Membership'
    ])
    .withMessage('Invalid benefit option'),
  body('deadline')
    .optional()
    .isISO8601()
    .withMessage('Invalid deadline format'),
  body('positions')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Positions must be between 1 and 100'),
  body('instructions')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Instructions must be less than 500 characters')
], createJob);

// @route   GET /api/jobs
// @desc    Get all jobs with filtering and pagination
// @access  Public
router.get('/', [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  query('category')
    .optional()
    .isIn([
      'Technology', 'Marketing', 'Finance', 'Healthcare', 'Education',
      'Design', 'Sales', 'Operations', 'Human Resources', 'Customer Service',
      'Manufacturing', 'Construction', 'Transportation', 'Other'
    ])
    .withMessage('Invalid category filter'),
  query('type')
    .optional()
    .isIn(['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship', 'Freelance', 'Remote'])
    .withMessage('Invalid type filter'),
  query('experienceLevel')
    .optional()
    .isIn(['Entry Level', 'Mid Level', 'Senior Level', 'Executive', 'Any'])
    .withMessage('Invalid experience level filter'),
  query('location')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Location filter must be less than 100 characters'),
  query('search')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'title', 'company', 'salary', 'applicationsCount'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
], getJobs);

// @route   GET /api/jobs/search
// @desc    Advanced job search
// @access  Public
router.get('/search', [
  query('q')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  query('skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),
  query('salaryMin')
    .optional()
    .isNumeric()
    .withMessage('Minimum salary must be a number'),
  query('salaryMax')
    .optional()
    .isNumeric()
    .withMessage('Maximum salary must be a number')
], searchJobs);

// @route   GET /api/jobs/featured
// @desc    Get featured jobs
// @access  Public
router.get('/featured', [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20')
], getFeaturedJobs);

// @route   GET /api/jobs/my-jobs
// @desc    Get jobs posted by current user
// @access  Private (Employer only)
router.get('/my-jobs', [
  auth,
  employerOnly,
  query('status')
    .optional()
    .isIn(['Open', 'Closed', 'Filled'])
    .withMessage('Invalid status filter'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
], getMyJobs);

// @route   GET /api/jobs/categories
// @desc    Get job categories with counts
// @access  Public
router.get('/categories', getJobCategories);

// @route   GET /api/jobs/stats
// @desc    Get job statistics
// @access  Private
router.get('/stats', auth, getJobStats);

// @route   GET /api/jobs/:id
// @desc    Get single job by ID
// @access  Public
router.get('/:id', [
  param('id').isMongoId().withMessage('Invalid job ID')
], getJobById);

// @route   PUT /api/jobs/:id
// @desc    Update job
// @access  Private (Job owner only)
router.put('/:id', [
  auth,
  employerOnly,
  param('id').isMongoId().withMessage('Invalid job ID'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 5, max: 100 })
    .withMessage('Job title must be between 5 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 100, max: 5000 })
    .withMessage('Job description must be between 100 and 5000 characters'),
  body('requirements')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Requirements must be less than 2000 characters'),
  body('location')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Location must be between 2 and 100 characters'),
  body('type')
    .optional()
    .isIn(['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship', 'Freelance', 'Remote'])
    .withMessage('Invalid job type'),
  body('experienceLevel')
    .optional()
    .isIn(['Entry Level', 'Mid Level', 'Senior Level', 'Executive', 'Any'])
    .withMessage('Invalid experience level'),
  body('salary')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Salary must be less than 50 characters'),
  body('deadline')
    .optional()
    .isISO8601()
    .withMessage('Invalid deadline format'),
  body('positions')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Positions must be between 1 and 100')
], updateJob);

// @route   DELETE /api/jobs/:id
// @desc    Delete job
// @access  Private (Job owner only)
router.delete('/:id', [
  auth,
  employerOnly,
  param('id').isMongoId().withMessage('Invalid job ID')
], deleteJob);

// @route   PATCH /api/jobs/:id/toggle-status
// @desc    Toggle job status (Open/Closed/Filled)
// @access  Private (Job owner only)
router.patch('/:id/toggle-status', [
  auth,
  employerOnly,
  param('id').isMongoId().withMessage('Invalid job ID'),
  body('status')
    .isIn(['Open', 'Closed', 'Filled'])
    .withMessage('Status must be Open, Closed, or Filled')
], toggleJobStatus);

module.exports = router;