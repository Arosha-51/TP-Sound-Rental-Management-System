// backend/scripts/createAdmin.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const ADMIN_EMAIL = 'tpsound.info@gmail.com';
const ADMIN_PASSWORD = '#TPSrentals';

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('📦 Connected to MongoDB...');

    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
      console.log('⚠️ Admin already exists:', existing.email, '| role:', existing.role);
      return process.exit(0);
    }

    const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);

    await User.create({
      name: 'Tony Prabath',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,        // pre-save middleware තියෙනවා නම් plain දාලත් හරි
      phone: '0715519846',     // ඇත්ත අංකය දාන්න
      nic: 'XXXXXXXXXXXXX',    // ඇත්ත NIC එක දාන්න
      address: 'Kuruwita',
      role: 'proprietor',      // 🔑 මේක තමයි වැදගත්ම දේ
      isVerified: true,        // 🔑 OTP flow එක නිසා — verified කරලාම හදනවා
    });

    console.log('✅ Proprietor account created:', ADMIN_EMAIL);
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createAdmin();