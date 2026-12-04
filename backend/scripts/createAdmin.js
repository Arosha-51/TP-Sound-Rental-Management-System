// backend/scripts/createAdmin.js
// One-off bootstrap script that creates the proprietor (admin) account.
// Run manually once (e.g. `node backend/scripts/createAdmin.js`) after the
// database is set up — it is idempotent, so running it again is a no-op.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// ===== ADMIN CREDENTIALS =====
const ADMIN_EMAIL = 'tpsound.info@gmail.com';
const ADMIN_PASSWORD = '#TPSrentals';

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('📦 Connected to MongoDB...');

    // Idempotency guard: skip creation if the account already exists
    // so re-running the script never duplicates the admin user.
    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
      console.log('⚠️ Admin already exists:', existing.email, '| role:', existing.role);
      return process.exit(0);
    }

    // Hash up-front for clarity, though the User model's pre-save
    // middleware would also hash a plain password on create().
    const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);

    await User.create({
      name: 'Tony Prabath',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,     // fine as plain text; pre-save middleware hashes it
      phone: '0715519846',          // real contact number
      nic: 'XXXXXXXXXXXXX',         // real NIC
      address: 'Kuruwita',
      role: 'proprietor',           // grants full admin access
      isVerified: true,             // pre-verified so the OTP flow never blocks login
    });

    console.log('✅ Proprietor account created:', ADMIN_EMAIL);
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createAdmin();