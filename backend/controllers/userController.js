const User = require('../models/User');
const Booking = require('../models/Booking');

// ===== PHONE NORMALIZER =====
// Mirrors the canonical storage format in the User schema (07XXXXXXXX).
// Strips spaces/dashes/brackets/plus signs and converts +94 / 94-prefixed /
// 9-digit numbers to the local 10-digit form before any regex check.
const normalizePhone = (phone) => {
  if (!phone || typeof phone !== 'string') return phone;
  let p = phone.replace(/[\s\-()+]/g, '');

  if (p.startsWith('+94')) {
    p = '0' + p.slice(3);
  } else if (p.startsWith('94') && p.length === 11) {
    p = '0' + p.slice(2);
  } else if (p.startsWith('0')) {
    p = '0' + p.replace(/^0+/, ''); // collapse leading zeros (covers "+94 07..." inputs)
  } else if (/^[1-9]\d{8}$/.test(p)) {
    p = '0' + p; // 9-digit input -> 10-digit local form
  }

  return p;
};

// ===== SHARED ERROR HANDLER =====
// Maps Mongo duplicate-key (code 11000) and validation errors to friendly
// 409/400 responses; anything else falls through to a generic 500.
const handleUserError = (res, err, defaultMsg = 'Server error. Please try again later.') => {
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    if (field === 'email') return res.status(409).json({ message: 'An account already exists with this email' });
    if (field === 'phone') return res.status(409).json({ message: 'This phone number is already used by another account' });
    return res.status(409).json({ message: 'An account already exists with these details' });
  }
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors)[0];
    return res.status(400).json({ message: first ? first.message : 'Invalid input data' });
  }
  console.error('User controller error:', err);
  return res.status(500).json({ message: defaultMsg });
};

// ===== UPDATE NOTIFICATION PREFERENCES =====
// @route   PUT /api/users/notification-prefs
// @access  Private (JWT protected)
// Toggles the email-alert flag for the logged-in user.
const updateNotificationPrefs = async (req, res) => {
  try {
    const { emailAlerts } = req.body;

    if (typeof emailAlerts !== 'boolean') {
      return res.status(400).json({ message: 'emailAlerts must be a boolean (true/false)' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { 'notificationPrefs.emailAlerts': emailAlerts } },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: emailAlerts
        ? 'Email alerts enabled — you will receive booking updates by email'
        : 'Email alerts disabled — you will only see updates in your notifications bell',
      notificationPrefs: updatedUser.notificationPrefs,
    });
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== GET NOTIFICATION PREFERENCES =====
// @route   GET /api/users/notification-prefs
// @access  Private (JWT protected)
const getNotificationPrefs = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('notificationPrefs');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({ notificationPrefs: user.notificationPrefs });
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== GET ALL CUSTOMERS =====
// Screen #16 — Customer Directory (admin only). Enriches each customer in
// memory with rental count, total spend on completed bookings, and an
// Active/Inactive status based on Approved/Active bookings.
const getCustomers = async (req, res) => {
  try {
    const customers = await User.find({ role: 'customer' })
      .select('-password -__v')
      .sort({ createdAt: -1 });

    const bookings = await Booking.find({}).select('customerId status totalFee startDate endDate equipmentId');

    const customersWithStats = customers.map((c) => {
      const obj = c.toObject();
      const mine = bookings.filter(
        (b) => b.customerId && b.customerId.toString() === c._id.toString()
      );
      obj.rentals = mine.length;
      obj.totalSpent = mine
        .filter((b) => b.status === 'Completed')
        .reduce((sum, b) => sum + (b.totalFee || 0), 0);
      obj.hasActive = mine.some((b) => ['Approved', 'Active'].includes(b.status));
      obj.status = obj.hasActive ? 'Active' : 'Inactive';
      return obj;
    });

    res.status(200).json(customersWithStats);
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== UPLOAD PROFILE PHOTO =====
// Accepts a base64 data URL. Size check is on the string length (~2MB
// after base64 overhead).
const uploadProfilePhoto = async (req, res) => {
  try {
    const { profileImage } = req.body;

    if (!profileImage) {
      return res.status(400).json({ message: 'Profile image is required' });
    }
    if (!profileImage.startsWith('data:image')) {
      return res.status(400).json({ message: 'Invalid image format' });
    }
    if (profileImage.length > 2_700_000) {
      return res.status(400).json({ message: 'Profile image must be under 2MB' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { profileImage } },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Profile photo updated',
      profileImage: updatedUser.profileImage,
      user: updatedUser,
    });
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== UPDATE OWN PROFILE =====
// Whitelisted-field update; users may only change their own record.
// Phone edits are normalized to the canonical 07XXXXXXXX format,
// format-checked, and verified unique before being applied.
const updateUserProfile = async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Not authorized to update this profile' });
    }

    const allowedUpdates = {};
    const { name, phone, address, profileImage } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      allowedUpdates.name = name.trim();
    }

    if (phone !== undefined) {
      if (!String(phone).trim()) {
        return res.status(400).json({ message: 'Phone number cannot be empty' });
      }
      const normalized = normalizePhone(String(phone).trim());

      // Canonical format check after normalization: 0 followed by 9 digits.
      if (!/^0\d{9}$/.test(normalized)) {
        return res.status(400).json({ message: 'Invalid phone number format (use 07XXXXXXXX)' });
      }

      const phoneOwner = await User.findOne({ phone: normalized });
      if (phoneOwner && phoneOwner._id.toString() !== req.params.id) {
        return res.status(409).json({
          message: 'This phone number is already used by another account',
        });
      }

      allowedUpdates.phone = normalized;
    }

    if (address !== undefined) allowedUpdates.address = address.trim();

    if (profileImage !== undefined) {
      if (profileImage && profileImage.length > 2_700_000) {
        return res.status(400).json({ message: 'Profile image must be under 2MB' });
      }
      allowedUpdates.profileImage = profileImage;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(updatedUser);
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== GET USER PROFILE =====
// Own profile, or the proprietor viewing any customer record.
const getUserProfile = async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.id && req.user.role !== 'proprietor') {
      return res.status(403).json({ message: 'Not authorized to view this profile' });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== DELETE OWN ACCOUNT =====
// Refuses deletion while active/pending bookings exist, then wipes the
// user's booking history and the account itself.
const deleteUserAccount = async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Not authorized to delete this account' });
    }

    try {
      const activeCount = await Booking.countDocuments({
        customerId: req.params.id,
        status: { $in: ['Approved', 'Active', 'Pending'] },
      });
      if (activeCount > 0) {
        return res.status(400).json({
          message: 'You have active or pending bookings. Please complete or cancel them before deleting your account.',
        });
      }
      await Booking.deleteMany({ customerId: req.params.id });
    } catch (bookingErr) {
      console.error('Booking cleanup warning:', bookingErr.message);
    }

    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Account deleted successfully.' });
  } catch (err) {
    handleUserError(res, err);
  }
};

// ===== CHANGE PASSWORD =====
// Requires the current password; the pre-save hook hashes the new one.
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from current password' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    handleUserError(res, err);
  }
};

module.exports = {
  getCustomers,
  uploadProfilePhoto,
  updateUserProfile,
  getUserProfile,
  deleteUserAccount,
  changePassword,
  updateNotificationPrefs,
  getNotificationPrefs,
};