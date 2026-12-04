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
  getMe,            // 🆕
  changePassword,   // 🆕
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// ── Public routes ──
router.post('/register', registerUser);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', loginUser);

// ── Forgot Password (OTP based) ──
router.post('/forgot-password', forgotPassword);
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);

// ── 🆕 Private (logged-in) routes — Admin Settings profile & security ──
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);

module.exports = router;