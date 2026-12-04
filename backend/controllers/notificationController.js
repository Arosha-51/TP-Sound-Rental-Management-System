const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const Booking = require('../models/Booking');
const getUserId = (req) => req.user?._id || req.user?.id;

// The auth middleware sets the proprietor's role as 'proprietor', but we
// also accept 'admin' and a legacy isAdmin flag for backwards compatibility.
const isAdminUser = (req) =>
  req.user?.role === 'proprietor' ||
  req.user?.role === 'admin' ||
  req.user?.isAdmin === true;

// Admins see proprietor-targeted and broadcast notifications; customers
// only see their own.
const buildQuery = (req) =>
  isAdminUser(req)
    ? { targetRole: { $in: ['proprietor', 'all'] } }
    : { user: getUserId(req) };

// ===== GET MY NOTIFICATIONS =====
// GET /api/notifications
// Returns the latest 30 notifications for the current viewer plus an
// unread count. Admins get the shop-wide feed, customers get their own.
exports.getMyNotifications = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    // Backfill notifications from existing customer bookings if none exist yet
    if (!isAdminUser(req)) {
      const existingCount = await Notification.countDocuments({ user: userId });
      if (existingCount === 0) {
        const pastBookings = await Booking.find({ customerId: userId })
          .sort({ createdAt: -1 })
          .populate('equipmentId', 'name');

        if (pastBookings.length > 0) {
          const backfillDocs = pastBookings.map((b) => {
            const eqName = b.equipmentId?.name || 'equipment';
            const title =
              b.status === 'Approved' ? 'Booking Approved! 🎉'
              : b.status === 'Rejected' ? 'Booking Rejected'
              : b.status === 'Active' ? 'Gear Checked Out 🎸'
              : b.status === 'Completed' ? 'Rental Completed ✅'
              : b.status === 'Cancelled' ? 'Booking Cancelled ❌'
              : 'Booking Request Submitted 📝';

            return {
              user: userId,
              targetRole: 'customer',
              type: 'system',
              bookingId: b._id,
              title,
              message: `Your booking ${b.bookingId} (${eqName}) is currently ${b.status}.`,
              isRead: true,
              createdAt: b.updatedAt || b.createdAt,
            };
          });
          await Notification.insertMany(backfillDocs);
        }
      }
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

// ===== MARK ALL AS READ =====
// PUT /api/notifications/read-all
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

// ===== MARK SINGLE NOTIFICATION AS READ =====
// PUT /api/notifications/:id/read
// Admins can open any notification; customers can only touch their own,
// so the user field is enforced in the filter for non-admin requests.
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