const mongoose = require('mongoose');
const Notification = require('../models/Notification');

const getUserId = (req) => req.user?._id || req.user?.id;

// ✅ FIX: role eka 'proprietor' kiyalath check karanawa
// (authMiddleware.js eke admin eke role eka = proprietor)
// + backwards compatibility ekak widihata 'admin' / isAdmin= true
const isAdminUser = (req) =>
  req.user?.role === 'proprietor' ||
  req.user?.role === 'admin' ||
  req.user?.isAdmin === true;

// Admin ta proprietor-targeted + broadcast notifications,
// Customer ta tamge witharak
const buildQuery = (req) =>
  isAdminUser(req)
    ? { targetRole: { $in: ['proprietor', 'all'] } }
    : { user: getUserId(req) };

// ============================================
// GET /api/notifications — mage notifications
// ============================================
exports.getMyNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const notifications = await Notification.find(buildQuery(req))
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('bookingId', 'bookingId status');

    const unreadCount = await Notification.countDocuments({
      ...buildQuery(req),
      isRead: false,
    });

    res.status(200).json({ notifications, unreadCount });
  } catch (err) {
    console.error('getMyNotifications error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================
// PUT /api/notifications/read-all
// ============================================
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { ...buildQuery(req), isRead: false },
      { $set: { isRead: true } }
    );

    res.status(200).json({
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error('markAllAsRead error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ============================================
// PUT /api/notifications/:id/read
// ============================================
exports.markAsRead = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid ID format' });
    }

    const filter = isAdminUser(req)
      ? { _id: req.params.id }
      : { _id: req.params.id, user: getUserId(req) };

    const result = await Notification.updateOne(filter, {
      $set: { isRead: true },
    });

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json({ message: 'Marked as read' });
  } catch (err) {
    console.error('markAsRead error:', err);
    res.status(500).json({ message: err.message });
  }
};