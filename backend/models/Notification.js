const mongoose = require('mongoose');

// ===== NOTIFICATION MODEL =====
// Tracks admin and customer notifications for the booking workflow, covering
// events like a new request arriving or a contract being generated (UC-05 to
// UC-07). Each record targets either a specific user or a role.
const notificationSchema = new mongoose.Schema(
  {
    // Customer notifications resolve to a specific user; proprietor
    // notifications have user = null and targetRole = 'proprietor'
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
        'booking_submitted',   // admin: new booking request arrived
        'booking_cancelled',   // admin: customer cancelled a booking
        'booking_approved',
        'booking_rejected',
        'contract_generated',
        'return_processed',    // admin: check-in completed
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

// ===== INDEXES =====
// Compound indexes cover the two main query shapes — unread-by-role and
// unread-by-user — keeping the inbox listing fast as notifications grow.
notificationSchema.index({ targetRole: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);