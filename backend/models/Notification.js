const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    // Customer-targeted notifications walata witharak user eka set wenne.
    // Proprietor notifications walata user = null + targetRole = 'proprietor'
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    targetRole: {
      type: String,
      enum: ['customer', 'proprietor', 'all'],
      default: 'customer',
      index: true,
    },

    type: {
      type: String,
      enum: [
        'booking_submitted',   // Admin: new booking request eka awa
        'booking_cancelled',   // Admin: customer kenek cancel kale
        'booking_approved',
        'booking_rejected',
        'contract_generated',
        'return_processed',    // Admin: check-in sahamara una
        'booking_completed',
        'system',
      ],
      default: 'system',
    },

    title: { type: String, required: true },
    message: { type: String, required: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Efficient compound index
notificationSchema.index({ targetRole: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);