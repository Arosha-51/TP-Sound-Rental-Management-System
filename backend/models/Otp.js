const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, index: true },
  otpHash: { type: String, required: true }, // plain OTP save කරන්නේ නෑ!
  expiresAt: { type: Date, required: true }, // 10 min expiry
  attempts: { type: Number, default: 0 }, // wrong tries count

  // 🆕 Forgot Password flow එකට — OTP verify කරාට පස්සේ මෙතන
  //    short-lived reset token එකේ hash එක store වෙනවා.
  //    Register flow එකේදී මේක undefined — ප්‍රශ්නයක් නෑ.
  resetTokenHash: { type: String, default: null },
}, { timestamps: true });

// TTL index — expired OTP documents auto-delete වෙනවා
// ⚠️ NOTE: expireAfterSeconds: 600 කියන්නේ expiresAt එකෙන් 10 min ට
//    පස්සේ delete වෙනවා (ඒ කියන්නේ create වුනාට ~20 min පස්සේ).
//    ඒක ප්‍රශ්නයක් නෑ — logic layer එකේ expiry check එක (10 min)
//    දැනටමත් block කරනවා. TTL එක cleanup එකක් විතරයි.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 600 });

module.exports = mongoose.model('Otp', otpSchema);