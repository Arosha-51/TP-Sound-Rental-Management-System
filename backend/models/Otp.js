const mongoose = require('mongoose');

// ===== OTP MODEL =====
// Short-lived one-time codes used for email verification / password resets.
// Codes are stored as hashes only and self-destruct via a TTL index.
const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, index: true },
  otpHash: { type: String, required: true },       // never store the plain OTP
  expiresAt: { type: Date, required: true },        // 10 min expiry
  attempts: { type: Number, default: 0 },           // wrong tries count
}, { timestamps: true });

// ===== TTL INDEX =====
// MongoDB's TTL monitor automatically deletes documents about 10 minutes
// after their expiresAt timestamp, so expired codes clean themselves up
// without a cron job.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 600 });

module.exports = mongoose.model('Otp', otpSchema);