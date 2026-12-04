const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, index: true },
  otpHash: { type: String, required: true },       // plain OTP save කරන්නේ නෑ!
  expiresAt: { type: Date, required: true },        // 10 min expiry
  attempts: { type: Number, default: 0 },           // wrong tries count
}, { timestamps: true });

// TTL index — expired OTP documents auto-delete වෙනවා 10 min ට පස්සේ
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 600 });

module.exports = mongoose.model('Otp', otpSchema);