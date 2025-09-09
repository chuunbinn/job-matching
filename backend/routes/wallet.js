// routes/wallet.js
const express = require('express');
const { body } = require('express-validator');
const auth = require('../middleware/auth');
const {
  getWallet,
  cashIn,
  cashOut,
  getTransactions
} = require('../controllers/walletController');

const router = express.Router();

// @route   GET /api/wallet
router.get('/', auth, getWallet);

// @route   POST /api/wallet/cash-in
router.post('/cash-in', [
  body('amount').isNumeric().withMessage('Amount must be a number'),
  body('methodId').notEmpty().withMessage('MethodId must not empty'),
  body('note').optional({ values: 'falsy' })
], auth, cashIn);

// @route   POST /api/wallet/cash-out
router.post('/cash-out', [
  body('amount').isNumeric().withMessage('Amount must be a number'),
  body('methodId').notEmpty().withMessage('MethodId must not empty'),
  body('note').optional({ values: 'falsy' })
], auth, cashOut);

// @route   GET /api/wallet/transactions
router.get('/transactions', auth, getTransactions);

module.exports = router;
