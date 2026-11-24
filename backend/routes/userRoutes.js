const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  updateUserProfile,
  getUserProfile,
  deleteUserAccount,   // 🆕
} = require('../controllers/userController');

// All user routes are JWT protected
router.route('/:id')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile)
  .delete(protect, deleteUserAccount);   // 🆕 Delete account

module.exports = router;