const User = require('../models/User');
const twilio = require('twilio');
const jwt = require('jsonwebtoken');

// Initialize Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// @desc    Request OTP for login/register
// @route   POST /api/auth/request-otp
// @access  Public
exports.requestOTP = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ message: 'Phone number is required' });
    }

    // Check if user exists
    let user = await User.findOne({ phone });
    const isNewUser = !user;

    if (isNewUser) {
      // If user doesn't exist, create a temporary user
      user = new User({ phone });
    }

    // Generate OTP
    const otp = user.generateOTP();
    await user.save({ validateBeforeSave: false });

    // Send OTP via WhatsApp
    try {
      await twilioClient.messages.create({
        body: `Your verification code is: ${otp}`,
        from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
        to: `whatsapp:${phone}`
      });

      res.status(200).json({
        success: true,
        message: 'OTP sent successfully',
        isNewUser
      });
    } catch (error) {
      console.error('Twilio error:', error);
      return res.status(500).json({ 
        message: 'Failed to send OTP. Please try again later.' 
      });
    }
  } catch (error) {
    console.error('Request OTP error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Verify OTP and get token
// @route   POST /api/auth/verify-otp
// @access  Public
// In authController.js
exports.verifyOTP = async (req, res) => {
    try {
      const { phone, otp } = req.body;
  
      if (!phone || !otp) {
        return res.status(400).json({ message: 'Phone and OTP are required' });
      }
  
      // Find user by phone with OTP fields
      const user = await User.findOne({ phone }).select('+otp +otpExpires');
      if (!user) {
        return res.status(400).json({ message: 'Invalid phone number' });
      }
  
      // Check OTP
      const otpCheck = user.correctOTP(otp);
      if (!otpCheck.isValid) {
        const message = otpCheck.reason === 'expired' 
          ? 'OTP has expired. Please request a new one.' 
          : 'Invalid OTP. Please check and try again.';
        return res.status(400).json({ 
          success: false,
          message,
          errorType: otpCheck.reason
        });
      }
  
      // If user is not registered yet
      if (!user.isVerified) {
        return res.status(200).json({
          success: true,
          requiresRegistration: true,
          phone: user.phone
        });
      }
  
      // Generate JWT token for verified users
      const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );
  
      // Clear OTP
      user.otp = undefined;
      user.otpExpires = undefined;
      await user.save({ validateBeforeSave: false });
  
      res.status(200).json({
        success: true,
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone
        }
      });
    } catch (error) {
      console.error('Verify OTP error:', error);
      res.status(500).json({ message: 'Server error' });
    }
  };

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, phone, otp } = req.body;

    // Validate input
    if (!name || !email || !phone || !otp) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Find user by phone
    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(400).json({ message: 'Invalid phone number' });
    }

    // Verify OTP
    if (!user.correctOTP(otp)) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    // Check if email is already taken
    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.phone !== phone) {
      return res.status(400).json({ message: 'Email is already in use' });
    }

    // Update user
    user.name = name;
    user.email = email;
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;

    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: 'Server error' });
  }
};
