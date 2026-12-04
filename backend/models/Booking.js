const mongoose = require('mongoose');

// ===== BOOKING MODEL =====
// Rental booking record linking a customer to a piece of equipment for a
// date range. Carries the fee breakdown (total fee, late fee, damage
// charges, net refund) so settlements can be traced back to the contract.
const bookingSchema = new mongoose.Schema({
  bookingId: { type: String, unique: true, required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  equipmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  totalFee: { type: Number, required: true },
  status: {
    type: String,
    // 'Cancelled' added so customers can cancel a booking (FR-06)
    enum: ['Pending', 'Approved', 'Rejected', 'Active', 'Completed', 'Cancelled'],
    default: 'Pending',
  },
  cancelledAt: { type: Date, default: null }, // when the cancellation occurred
  actualReturnDate: { type: Date, default: null },
  lateFee: { type: Number, default: 0 },
  damageCharges: { type: Number, default: 0 },
  netRefund: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Booking', bookingSchema);