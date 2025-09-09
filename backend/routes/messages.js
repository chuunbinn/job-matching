// src/routes/messages.js
const express = require('express');
const { body, param, query } = require('express-validator');

const {
  sendMessage,
  getConversations,
  getMessages,
  markAsRead,
  deleteMessage,
  getUnreadCount,
  searchMessages,
  createConversation,
  archiveConversation,
  blockUser,
  unblockUser
} = require('../controllers/messageController');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

// @route   POST /api/messages
// @desc    Send a message
// @access  Private
router.post('/', [
  auth,
  // upload.array('attachments', 5),
  body('recipientId')
    .isMongoId()
    .withMessage('Invalid recipient ID'),
  body('content')
    .trim()
    .notEmpty()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message content must be between 1 and 1000 characters'),
  body('messageType')
    .optional()
    .isIn(['text', 'image', 'file', 'application_related'])
    .withMessage('Invalid message type'),
  body('applicationId')
    .optional()
    .isMongoId()
    .withMessage('Invalid application ID'),
  body('jobId')
    .optional()
    .isMongoId()
    .withMessage('Invalid job ID')
], sendMessage);

// @route   POST /api/messages/conversations
// @desc    Create a new conversation
// @access  Private
router.post('/conversations', [
  auth,
  body('participantId')
    .isMongoId()
    .withMessage('Invalid participant ID'),
  body('subject')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Subject must be between 1 and 200 characters'),
  body('initialMessage')
    .trim()
    .notEmpty()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Initial message must be between 1 and 1000 characters')
], createConversation);

// @route   GET /api/messages/conversations
// @desc    Get conversations for current user
// @access  Private
router.get('/conversations', [
  auth,
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  query('archived')
    .optional()
    .isBoolean()
    .withMessage('Archived must be a boolean')
], getConversations);

// @route   GET /api/messages/unread-count
// @desc    Get unread message count
// @access  Private
router.get('/unread-count', auth, getUnreadCount);

// @route   GET /api/messages/search
// @desc    Search messages
// @access  Private
router.get('/search', [
  auth,
  query('q')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  query('conversationId')
    .optional()
    .isMongoId()
    .withMessage('Invalid conversation ID')
], searchMessages);

// @route   GET /api/messages/blocked-users
// @desc    Get blocked users
// @access  Private
// router.get('/blocked-users', auth, getBlockedUsers);

// @route   GET /api/messages/:conversationId
// @desc    Get messages in a conversation
// @access  Private
router.get('/:conversationId', [
  auth,
  param('conversationId').notEmpty().withMessage('Conversation ID is required'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
], getMessages);

// @route   PATCH /api/messages/:conversationId/read
// @desc    Mark messages as read
// @access  Private
router.patch('/:conversationId/read', [
  auth,
  param('conversationId').notEmpty().withMessage('Conversation ID is required')
], markAsRead);

// @route   PATCH /api/messages/:conversationId/archive
// @desc    Archive a conversation
// @access  Private
router.patch('/:conversationId/archive', [
  auth,
  param('conversationId').notEmpty().withMessage('Conversation ID is required')
], archiveConversation);

// @route   POST /api/messages/block/:userId
// @desc    Block a user
// @access  Private
router.post('/block/:userId', [
  auth,
  param('userId').isMongoId().withMessage('Invalid user ID')
], blockUser);

// @route   DELETE /api/messages/block/:userId
// @desc    Unblock a user
// @access  Private
router.delete('/block/:userId', [
  auth,
  param('userId').isMongoId().withMessage('Invalid user ID')
], unblockUser);

// @route   DELETE /api/messages/:id
// @desc    Delete a message
// @access  Private
router.delete('/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid message ID')
], deleteMessage);

module.exports = router;