const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const { validationResult } = require('express-validator');

// @desc    Get wallet balance
// @route   GET /api/wallet
// @access  Private
const getWallet = async (req, res) => {
    try {
        const wallet = await Wallet.findOne({ user: req.user.id });
        if (!wallet) {
            return res.status(404).json({ success: false, message: 'Wallet not found' });
        }
        res.json({ success: true, balance: wallet.balance, wallet });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// @desc    Cash in to wallet
// @route   POST /api/wallet/cash-in
// @access  Private
const cashIn = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation errors',
                errors: errors.array()
            });
        }

        const { amount, methodId, note } = req.body;
        if (amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Amount must be greater than zero'
            });
        }

        const wallet = await Wallet.findOne({ user: req.user.id });
        if (!wallet) {
            return res.status(404).json({
                success: false,
                message: 'Wallet not found'
            });
        }

        wallet.balance += amount;
        await wallet.save();

        const transaction = await Transaction.create({
            wallet: wallet._id,
            type: 'CASH_IN',
            amount: amount,
            methodId: methodId,
            note: note,
            status: 'SUCCESS'
        });

        res.status(200).json({
            success: true,
            message: 'Cash in successful',
            wallet,
            transaction
        });

    } catch (error) {
        console.error('Cash in error:', error);
        res.status(500).json({
            success: false,
            message: 'Cash in failed. Please try again.'
        });
    }
};

// @desc    Cash out from wallet
// @route   POST /api/wallet/cash-out
// @access  Private
const cashOut = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation errors',
                errors: errors.array()
            });
        }

        const { amount, methodId, note } = req.body;
        if (amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Amount must be greater than zero'
            });
        }

        const wallet = await Wallet.findOne({ user: req.user.id });
        if (!wallet) {
            return res.status(404).json({
                success: false,
                message: 'Wallet not found'
            });
        }

        if (wallet.balance < amount) {
            return res.status(400).json({
                success: false,
                message: 'Insufficient balance'
            });
        }

        wallet.balance -= amount;
        await wallet.save();

        const transaction = await Transaction.create({
            wallet: wallet._id,
            type: 'CASH_OUT',
            amount: amount,
            methodId: methodId,
            note: note,
            status: 'SUCCESS'
        });

        res.status(200).json({
            success: true,
            message: 'Cash out successful',
            wallet,
            transaction
        });

    } catch (error) {
        console.error('Cash out error:', error);
        res.status(500).json({
            success: false,
            message: 'Cash out failed. Please try again.'
        });
    }
};

// @desc    Get transaction history
// @route   GET /api/wallet/transactions
// @access  Private
const getTransactions = async (req, res) => {
    try {
        const transactions = await Transaction.find({ user: req.user.id })
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            transactions
        });
    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch transactions'
        });
    }
};

module.exports = {
    getWallet,
    cashIn,
    cashOut,
    getTransactions
};
