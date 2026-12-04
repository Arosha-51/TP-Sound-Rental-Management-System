const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  markAllAsRead,
  markAsRead,
} = require('../controllers/notificationController');

const { protect, adminOnly } = require('../middleware/authMiddleware');

// Read = log-in kala anyone (admin or customer)
router.route('/').get(protect, getMyNotifications);
router.route('/read-all').put(protect, markAllAsRead);
router.route('/:id/read').put(protect, markAsRead);

module.exports = router;