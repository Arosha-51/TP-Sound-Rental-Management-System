const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getUserProfile,
  updateUserProfile,
  uploadProfilePhoto,
  changePassword, // 🆕
  deleteUserAccount,
} = require('../controllers/userController');

// 🆕 Change password (own account) — /:id ekata KALIN danna, nathnam
//    Express /:id eka "password" kiyala match karawai!
router.put('/password', protect, changePassword);

// 🆕 Upload profile photo (base64)
router.put('/profile/photo', protect, uploadProfilePhoto);

// All user routes are JWT protected
router.route('/:id')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile)
  .delete(protect, deleteUserAccount);

module.exports = router;