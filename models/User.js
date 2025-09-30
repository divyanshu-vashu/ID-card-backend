const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide your name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  phone: {
    type: String,
    required: [true, 'Please provide your phone number'],
    unique: true,
    validate: {
      validator: function(v) {
        return /^\+?[1-9]\d{9,14}$/.test(v);
      },
      message: props => `${props.value} is not a valid phone number!`
    }
  },
  otp: {
    type: String,
    select: false,
    expires: 20 * 60 * 1000 
  },
  otpExpires: {
    type: Date,
    select: false
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Generate OTP
userSchema.methods.generateOTP = function() {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.otp = otp;
  this.otpExpires = Date.now() + 20 * 60 * 1000; // OTP valid for 20 minutes
  return otp;
};

// Check if OTP is valid
userSchema.methods.correctOTP = function(candidateOTP) {
    if (this.otp !== candidateOTP) {
      return { isValid: false, reason: 'invalid' };
    }
    if (this.otpExpires < new Date()) {
      return { isValid: false, reason: 'expired' };
    }
    return { isValid: true };
  };

const User = mongoose.model('User', userSchema);

module.exports = User;
