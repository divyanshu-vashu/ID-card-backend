const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

// @route   GET api/user/me
// @desc    Get current user
// @access  Private
router.get('/me', userController.getCurrentUser);

module.exports = router;

