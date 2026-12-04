const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/authMiddleware');
const {
  getCustomers,
  getUserProfile,
  updateUserProfile,
  uploadProfilePhoto,
  changePassword,
  deleteUserAccount,
  updateNotificationPrefs, // 🆕
  getNotificationPrefs,    // 🆕
} = require('../controllers/userController');

// Customer Directory (Screen #16) — Proprietor witharai
router.get(['/', '/customers'], protect, adminOnly, getCustomers);

// ============================================
// 🆕 Notification Preferences — Email Alerts toggle
// /:id ekata KALIN danna — path conflict wenne na
// ============================================
router.put('/notification-prefs', protect, updateNotificationPrefs);
router.get('/notification-prefs', protect, getNotificationPrefs);

// Static routes
router.put('/password', protect, changePassword);
router.put('/profile/photo', protect, uploadProfilePhoto);

// Own profile CRUD — JWT protected
router.route('/:id')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile)
  .delete(protect, deleteUserAccount);

module.exports = router;