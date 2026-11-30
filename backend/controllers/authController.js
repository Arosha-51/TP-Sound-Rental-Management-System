const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Otp = require('../models/Otp');
const sendOtpEmail = require('../config/mailer');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'secret123', {
    expiresIn: '30d',
  });
};

// Sanitize user object — password කවුරුටත් යවන්නේ නෑ
const sanitizeUser = (user) => {
  const obj = user.toObject();
  delete obj.password;
  return obj;
};

// OTP generate කරලා save කරලා email එකට යවනා helper
const createAndSendOtp = async (user) => {
  const otp = crypto.randomInt(100000, 999999).toString();

  // කලින් OTP එකක් තියෙනවා නම් delete කරනවා
  await Otp.deleteOne({ email: user.email });

  await Otp.create({
    email: user.email,
    otpHash: await bcrypt.hash(otp, 10), // plain OTP save කරන්නේ නෑ
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 min
  });

  await sendOtpEmail(user.email, otp, user.name);
};

// @desc Register a new user → OTP sent to email
// @route POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, nic, address, profileImage } = req.body;

    // Required fields check
    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: 'Name, email, password and phone are required' });
    }

    // Email format check
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    const existing = await User.findOne({ email });

    // දැනටමත් verify වෙච්ච user කෙනෙක් නම් block කරනවා
    if (existing && existing.isVerified) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Verified නැති user කෙනෙක් නම් update කරනවා, නැත්නම් අලුතින් create කරනවා
    let user;
    if (existing) {
      user = existing;
      user.name = name;
      user.phone = phone;
      user.nic = nic;
      user.address = address || '';
      user.profileImage = profileImage || null;
      user.password = password; // pre-save middleware එකෙන් hash වෙනවා
      user.isVerified = false;
      await user.save();
    } else {
      user = await User.create({
        name,
        email,
        password,
        phone,
        nic,
        address,
        profileImage,
        role: 'customer', // Default role is customer
      });
    }

    // OTP යවනවා
    await createAndSendOtp(user);

    res.status(201).json({
      message: 'Registration successful! A 6-digit OTP has been sent to your email. Please verify.',
      email: user.email,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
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

    const otpDoc = await Otp.findOne({ email });
    if (!otpDoc) {
      return res.status(400).json({ message: 'OTP expired or not found. Please register again.' });
    }

    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ email });
      return res.status(400).json({ message: 'OTP expired. Please register again.' });
    }

    // Wrong attempts limit — 5ට පස්සේ block
    if (otpDoc.attempts >= 5) {
      await Otp.deleteOne({ email });
      return res.status(400).json({ message: 'Too many wrong attempts. Please register again.' });
    }

    const isMatch = await bcrypt.compare(otp.toString(), otpDoc.otpHash);
    if (!isMatch) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      return res.status(400).json({
        message: `Invalid OTP. ${5 - otpDoc.attempts} attempts left.`,
      });
    }

    // ✅ OTP match — account activate
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'User not found. Please register again.' });
    }

    user.isVerified = true;
    await user.save();
    await Otp.deleteOne({ email });

    res.status(200).json({
      message: 'Account verified successfully!',
      ...sanitizeUser(user),
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Resend OTP
// @route POST /api/auth/resend-otp
const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: 'Account already verified. Please login.' });
    }

    await createAndSendOtp(user);

    res.status(200).json({ message: 'New OTP sent to your email.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Authenticate a user (verified users only)
// @route POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check for user email
    const user = await User.findOne({ email });

    if (user && (await user.matchPassword(password))) {
      // ⭐ Verified නැත්නම් login කරන්න බෑ — අලුත් OTP එකක් යවනවා
      if (!user.isVerified) {
        await createAndSendOtp(user);
        return res.status(403).json({
          message: 'Account not verified. A new OTP has been sent to your email.',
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
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
};