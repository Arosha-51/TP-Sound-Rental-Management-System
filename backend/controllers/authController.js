const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Otp = require('../models/Otp');
const sendOtpEmail = require('../config/mailer');

// ============================================
// 🔒 ADMIN SETTINGS — HARD-LOCKED IDENTITY
// (Register wenakam unath Settings page eke
//  hamawelawema me deka witharak penenawa)
// ============================================
const PROPRIETOR_LOCK = {
  name: 'Tony Prabath',
  email: 'tpsound.info@gmail.com',
  role: 'proprietor',
};

// ============================================
// Generate JWT Token
// ============================================
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'secret123', {
    expiresIn: '30d',
  });
};

// ============================================
// Sanitize user object — password කවුරුටත් යවන්නේ නෑ
// ============================================
const sanitizeUser = (user) => {
  const obj = user.toObject();
  delete obj.password;
  return obj;
};

// ============================================
// 🔄 SAFE ERROR HANDLER
// ============================================
const handleControllerError = (res, error, defaultMsg = 'Server error. Please try again later.') => {
  if (error && error.code === 11000) {
    return res.status(409).json({
      message: User.getDuplicateMessage
        ? User.getDuplicateMessage(error)
        : 'An account already exists with these details',
    });
  }
  if (error && error.name === 'ValidationError') {
    const firstError = Object.values(error.errors)[0];
    return res.status(400).json({ message: firstError ? firstError.message : 'Invalid input data' });
  }
  console.error('Auth error:', error);
  return res.status(500).json({ message: defaultMsg });
};

// ============================================
// 🔄 EMAIL-SENDING SAFETY WRAPPER
// ============================================
const trySendOtpEmail = async (user, purpose) => {
  try {
    await createAndSendOtp(user, purpose);
    return true;
  } catch (emailError) {
    console.error('❌ OTP email send failed (SMTP):', emailError.message);
    return false;
  }
};

// ============================================
// OTP generate + save + email
// purpose: 'register' | 'reset'
// ============================================
const createAndSendOtp = async (user, purpose = 'register') => {
  const otp = crypto.randomInt(100000, 999999).toString();

  await Otp.deleteOne({ email: user.email });

  await Otp.create({
    email: user.email,
    otpHash: await bcrypt.hash(otp, 10),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 min
  });

  await sendOtpEmail(user.email, otp, user.name, purpose);
};

// ============================================
// Input validation helper
// ============================================
const validateRegisterInput = ({ name, email, password, phone, nic, role = 'customer' }) => {
  if (!name || !name.trim()) return 'Name is required';
  if (!email) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email format';
  if (!password) return 'Password is required';
  if (password.length < 6) return 'Password must be at least 6 characters';
  if (!phone || !phone.trim()) return 'Phone number is required';
  if (role === 'customer' && (!nic || !nic.trim())) return 'NIC is required';
  return null;
};

// ─────────────────────────────────────────────
// GET ME & CHANGE PASSWORD 🆕 (Admin Settings)
// ─────────────────────────────────────────────

// @desc Get currently logged-in user's profile (name, email, role)
// @route GET /api/auth/me
// @access Private (protect middleware — req.user set වෙනවා)
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('name email role profileImage');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // 🔒 Proprietor account ekak nam — Settings page ekata HARD-LOCKED
    // identity eka yawanna (DB eketh registered details change unath
    // display eka change wenne na). Customersata real values.
    if (user.role === 'proprietor') {
      return res.status(200).json({
        ...PROPRIETOR_LOCK,
        profileImage: user.profileImage || null,
      });
    }

    res.status(200).json({
      name: user.name,
      email: user.email,
      role: user.role,
      profileImage: user.profileImage || null,
    });
  } catch (error) {
    handleControllerError(res, error, 'Failed to load profile');
  }
};

// @desc Change password of the logged-in user (admin/customer okkoma)
// @route PUT /api/auth/change-password
// @access Private (protect middleware)
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters' });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({ message: 'New password must be different from the current password' });
    }

    // Fresh fetch with password included (protect eken password select karala na)
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // ✅ User model eke thiyena matchPassword() method eka use karanawa
    // (login ekee use karana ekema — hash compare logic eka ekma kenekta witharak)
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // pre-save middleware eken hash wenne — manual bcrypt.hash ONA NA
    user.password = newPassword;
    await user.save();

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (error) {
    handleControllerError(res, error, 'Failed to update password');
  }
};

// ─────────────────────────────────────────────
// REGISTRATION & VERIFICATION
// ─────────────────────────────────────────────

// @desc Register a new user → OTP sent to email
// @route POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, nic, address, profileImage } = req.body;

    const validationError = validateRegisterInput({ name, email, password, phone, nic });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });

    if (existing && existing.isVerified) {
      return res.status(409).json({ message: 'User already exists with this email. Please login.' });
    }

    // Phone duplicate check (normalized via schema hook)
    const existingByPhone = await User.findOne({ phone: phone.trim() });
    if (existingByPhone) {
      const isSameUser = existing && existingByPhone._id.equals(existing._id);
      if (!isSameUser) {
        if (existingByPhone.isVerified) {
          return res.status(409).json({
            message: 'An account already exists with this phone number. Please login or use a different phone number.',
          });
        }
        await User.deleteOne({ _id: existingByPhone._id });
      }
    }

    let user;
    if (existing) {
      user = existing;
      user.name = name.trim();
      user.phone = phone.trim();
      user.nic = nic.trim();
      user.address = address || '';
      user.profileImage = profileImage || null;
      user.password = password; // pre-save middleware eken hash wenne
      user.isVerified = false;
      await user.save();
    } else {
      user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        phone: phone.trim(),
        nic: nic.trim(),
        address,
        profileImage,
        role: 'customer',
      });
    }

    const emailSent = await trySendOtpEmail(user, 'register');

    if (!emailSent) {
      return res.status(500).json({
        message: 'Account created, but the OTP email could not be sent. Please use "Resend OTP" in a moment.',
        email: user.email,
      });
    }

    res.status(201).json({
      message: 'Registration successful! A 6-digit OTP has been sent to your email. Please verify.',
      email: user.email,
    });
  } catch (error) {
    handleControllerError(res, error, 'Registration failed. Please try again.');
  }
};

// @desc Verify OTP → activate account
// @route POST /api/auth/verify-otp
const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const otpDoc = await Otp.findOne({ email: email.toLowerCase().trim() });
    if (!otpDoc) {
      return res.status(400).json({ message: 'OTP expired or not found. Please register again.' });
    }

    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ email: otpDoc.email });
      return res.status(400).json({ message: 'OTP expired. Please register again.' });
    }

    if ((otpDoc.attempts || 0) >= 5) {
      await Otp.deleteOne({ email: otpDoc.email });
      return res.status(400).json({ message: 'Too many wrong attempts. Please register again.' });
    }

    const isMatch = await bcrypt.compare(otp.toString(), otpDoc.otpHash);
    if (!isMatch) {
      otpDoc.attempts = (otpDoc.attempts || 0) + 1;
      await otpDoc.save();
      return res.status(400).json({
        message: `Invalid OTP. ${5 - otpDoc.attempts} attempt${5 - otpDoc.attempts === 1 ? '' : 's'} left.`,
      });
    }

    const user = await User.findOne({ email: otpDoc.email });
    if (!user) {
      return res.status(400).json({ message: 'User not found. Please register again.' });
    }

    user.isVerified = true;
    await user.save();
    await Otp.deleteOne({ email: otpDoc.email });

    res.status(200).json({
      message: 'Account verified successfully!',
      ...sanitizeUser(user),
      token: generateToken(user._id),
    });
  } catch (error) {
    handleControllerError(res, error);
  }
};

// @desc Resend OTP
// @route POST /api/auth/resend-otp
const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found. Please register first.' });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: 'Account already verified. Please login.' });
    }

    const emailSent = await trySendOtpEmail(user, 'register');
    if (!emailSent) {
      return res.status(500).json({
        message: 'Could not send the OTP email right now. Please try again in a minute.',
      });
    }

    res.status(200).json({ message: 'New OTP sent to your email.' });
  } catch (error) {
    handleControllerError(res, error);
  }
};

// ─────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────

// @desc Authenticate a user (verified users only)
// @route POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (user && (await user.matchPassword(password))) {
      if (!user.isVerified) {
        const emailSent = await trySendOtpEmail(user, 'register');

        return res.status(403).json({
          message: emailSent
            ? 'Account not verified. A new OTP has been sent to your email.'
            : 'Account not verified. We could not send a new OTP right now — please click "Resend OTP" shortly.',
          email: user.email,
          needsVerification: true,
        });
      }

      res.json({
        ...sanitizeUser(user),
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    handleControllerError(res, error);
  }
};

// ─────────────────────────────────────────────
// FORGOT PASSWORD (OTP Based)
// ─────────────────────────────────────────────

// @desc Send password reset OTP to email
// @route POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(200).json({
        message: 'If an account exists with this email, a reset OTP has been sent.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      return res.status(200).json({
        message: 'If an account exists with this email, a reset OTP has been sent.',
      });
    }

    const emailSent = await trySendOtpEmail(user, 'reset');
    if (!emailSent) {
      return res.status(500).json({
        message: 'Could not send the reset OTP email right now. Please try again shortly.',
      });
    }

    res.status(200).json({
      message: 'A 6-digit password reset OTP has been sent to your email.',
      email: user.email,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
};

// @desc Verify reset OTP → returns a short-lived reset token
// @route POST /api/auth/verify-reset-otp
const verifyResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const otpDoc = await Otp.findOne({ email: email.toLowerCase().trim() });
    if (!otpDoc) {
      return res.status(400).json({ message: 'OTP expired or not found. Please request a new one.' });
    }

    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ email: otpDoc.email });
      return res.status(400).json({ message: 'OTP expired. Please request a new one.' });
    }

    if ((otpDoc.attempts || 0) >= 5) {
      await Otp.deleteOne({ email: otpDoc.email });
      return res.status(400).json({ message: 'Too many wrong attempts. Please request a new OTP.' });
    }

    const isMatch = await bcrypt.compare(otp.toString(), otpDoc.otpHash);
    if (!isMatch) {
      otpDoc.attempts = (otpDoc.attempts || 0) + 1;
      await otpDoc.save();
      return res.status(400).json({
        message: `Invalid OTP. ${5 - otpDoc.attempts} attempt${5 - otpDoc.attempts === 1 ? '' : 's'} left.`,
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    otpDoc.resetTokenHash = await bcrypt.hash(resetToken, 10);
    otpDoc.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    otpDoc.attempts = 0;
    await otpDoc.save();

    res.status(200).json({
      message: 'OTP verified successfully. You can now set a new password.',
      resetToken,
    });
  } catch (error) {
    handleControllerError(res, error);
  }
};

// @desc Reset password using reset token
// @route POST /api/auth/reset-password
const resetPassword = async (req, res) => {
  try {
    const { email, resetToken, password } = req.body;

    if (!email || !resetToken || !password) {
      return res.status(400).json({ message: 'Email, reset token and new password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const otpDoc = await Otp.findOne({ email: email.toLowerCase().trim() });
    if (!otpDoc || !otpDoc.resetTokenHash) {
      return res.status(400).json({ message: 'Reset session expired. Please start again.' });
    }

    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ email: otpDoc.email });
      return res.status(400).json({ message: 'Reset session expired. Please start again.' });
    }

    const isMatch = await bcrypt.compare(resetToken, otpDoc.resetTokenHash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid reset token. Please start again.' });
    }

    const user = await User.findOne({ email: otpDoc.email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.password = password;
    user.isVerified = true;
    await user.save();

    await Otp.deleteOne({ email: otpDoc.email });

    res.status(200).json({
      message: 'Password reset successful! You can now login with your new password.',
    });
  } catch (error) {
    handleControllerError(res, error);
  }
};

module.exports = {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getMe,            // 🆕
  changePassword,   // 🆕
};