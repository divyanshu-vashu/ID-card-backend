const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// @route   POST api/auth/request-otp
// @desc    Request OTP for login/register
// @access  Public
router.post('/request-otp', authController.requestOTP);

// @route   POST api/auth/verify-otp
// @desc    Verify OTP and get token
// @access  Public
router.post('/verify-otp', authController.verifyOTP);

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', authController.register);

module.exports = router;
