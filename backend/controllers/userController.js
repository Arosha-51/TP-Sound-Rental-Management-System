const User = require('../models/User');

// @desc   Update logged-in user's own profile
// @route  PUT /api/users/:id
// @access Private (JWT protected)
const updateUserProfile = async (req, res) => {
  try {
    // Security: user ට තමන්ගේම profile එක විතරයි වෙනස් කරන්න පුළුවන්
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Not authorized to update this profile' });
    }

    // Whitelist: email / password / role / NIC මෙතනින් change කරන්න බෑ
    const allowedUpdates = {};
    const { name, phone, address, profileImage } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      allowedUpdates.name = name.trim();
    }
    if (phone !== undefined) allowedUpdates.phone = phone.trim();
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
    ).select('-password'); // password කවුරුටත් යවන්නේ නෑ

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(updatedUser);
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ message: 'Server error. Please try again later.' });
  }
};

// @desc   Get logged-in user's profile
// @route  GET /api/users/:id
// @access Private
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc   Delete logged-in user's own account
// @route  DELETE /api/users/:id
// @access Private (JWT protected)
const deleteUserAccount = async (req, res) => {
  try {
    // Security: user ට තමන්ගේම account එක විතරයි delete කරන්න පුළුවන්
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Not authorized to delete this account' });
    }

    // User ගේ rental bookings ටික clean කරනවා (orphan records ඉතුරු වෙන්නේ නෑ)
    try {
      const Booking = require('../models/Booking');
      await Booking.deleteMany({ customerId: req.params.id });
    } catch (bookingErr) {
      // Booking model එක හම්බවෙන්නේ නැත්නම් warning — account delete එක block වෙන්නේ නෑ
      console.error('Booking cleanup warning:', bookingErr.message);
    }

    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Account deleted successfully.' });
  } catch (err) {
    console.error('Account delete error:', err);
    res.status(500).json({ message: 'Server error. Please try again later.' });
  }
};

module.exports = { updateUserProfile, getUserProfile, deleteUserAccount };