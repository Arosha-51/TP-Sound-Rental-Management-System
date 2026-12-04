const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  markAllAsRead,
  markAsRead,
} = require('../controllers/notificationController');

const { protect, adminOnly } = require('../middleware/authMiddleware');

// ===== NOTIFICATION ROUTES =====
// All routes require login (JWT). Each user only sees their own
// notifications — filtering by the authenticated user happens in
// the controller. No adminOnly needed, since both customers and
// the admin receive notifications for their own account.

// Fetch notifications for the logged-in user.
router.route('/').get(protect, getMyNotifications);

// Mark every unread notification as read in one request.
router.route('/read-all').put(protect, markAllAsRead);

// Mark a single notification as read by its ID.
router.route('/:id/read').put(protect, markAsRead);

module.exports = router;