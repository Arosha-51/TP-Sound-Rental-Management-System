const express = require('express');
const router = express.Router();
const {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getMe,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// ===== AUTH ROUTES =====
// OTP-based registration, login, and account verification for the user model.

// --- Public routes ---
router.post('/register', registerUser);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', loginUser);

// --- Forgot Password (OTP based) ---
router.post('/forgot-password', forgotPassword);
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);

// --- Private (logged-in) routes ---
// Used by the Admin Settings profile and security screens.
// These endpoints require a valid JWT via the protect middleware.
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);

module.exports = router;