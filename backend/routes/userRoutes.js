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
  updateNotificationPrefs,
  getNotificationPrefs,
} = require('../controllers/userController');

// ===== CUSTOMER DIRECTORY (Screen #16) =====
// Admin-only route for the proprietor's customer directory view.
// Registered both as '/' and '/customers' for backward compatibility.

router.get(['/', '/customers'], protect, adminOnly, getCustomers);

// ===== NOTIFICATION PREFERENCES =====
// Email alert toggle endpoints. Must be declared BEFORE the '/:id'
// route below, otherwise they would be swallowed by the dynamic
// ':id' parameter and never match.

router.put('/notification-prefs', protect, updateNotificationPrefs);
router.get('/notification-prefs', protect, getNotificationPrefs);

// ===== OTHER STATIC ROUTES =====

router.put('/password', protect, changePassword);
router.put('/profile/photo', protect, uploadProfilePhoto);

// ===== OWN PROFILE =====
// JWT-protected CRUD for a user's own profile — the ':id' is
// validated against the authenticated user in the controller,
// so customers can only read, update, or delete their own account.

router.route('/:id')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile)
  .delete(protect, deleteUserAccount);

module.exports = router;