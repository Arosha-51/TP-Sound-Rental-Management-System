const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ============================================
// Phone number normalizer (Sri Lanka format)
// 0771234567 / +94771234567 / 94771234567 → 0771234567
// ============================================
const normalizePhone = (phone) => {
  if (!phone || typeof phone !== 'string') return phone; // guard: undefined/null/object safe
  let p = phone.replace(/[\s\-()]/g, '');

  if (p.startsWith('+94')) p = '0' + p.slice(3);
  else if (p.startsWith('94') && p.length === 11) p = '0' + p.slice(2);

  return p;
};

// ============================================
// User Schema
// ============================================
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email format'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },

    role: {
      type: String,
      enum: ['customer', 'proprietor'],
      default: 'customer',
    },

    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      validate: {
        validator: function (v) {
          return /^0\d{9}$/.test(v) || /^\+94\d{9}$/.test(v);
        },
        message: 'Invalid phone number format (use 07XXXXXXXX)',
      },
    },

    nic: {
      type: String,
      required: [
        function () {
          return this.role === 'customer';
        },
        'NIC is required for customers',
      ],
      trim: true,
      validate: {
        validator: function (v) {
          if (this.role !== 'customer') return true;
          if (!v) return false;
          return /^\d{9}[VX]$/.test(v.toUpperCase()) || /^\d{12}$/.test(v);
        },
        message: 'Invalid NIC format (e.g. 912345678V or 199123456789)',
      },
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    address: {
      type: String,
      default: '',
    },

    profileImage: {
      type: String,
      default: null,
    },

    // 🆕 Notification preferences — Email Alerts toggle eken control karanawa
    notificationPrefs: {
      emailAlerts: {
        type: Boolean,
        default: true, // toggle ON by default — customer one nam OFF karanna puluwan
      },
    },
  },
  {
    timestamps: true,
  }
);

// ============================================
// PRE-SAVE HOOK (single, merged)
// ============================================
userSchema.pre('save', async function () {
  // --- Phone normalization ---
  if (this.isModified('phone') && this.phone && typeof this.phone === 'string') {
    this.phone = normalizePhone(this.phone);
  }

  // --- Password hashing ---
  if (this.isModified('password') && this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

// ============================================
// PRE-FINDONE HOOK
// ============================================
userSchema.pre('findOne', async function () {
  try {
    const query = this.getQuery();
    if (typeof query.phone === 'string') {
      query.phone = normalizePhone(query.phone);
    }
  } catch (hookError) {
    console.error('User pre(findOne) hook warning:', hookError.message);
  }
});

// ============================================
// Password compare
// ============================================
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!enteredPassword || !this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

// ============================================
// Duplicate (E11000) error helpers
// ============================================
userSchema.statics.isDuplicateError = function (err) {
  return err && err.code === 11000;
};

userSchema.statics.getDuplicateMessage = function (err) {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  if (field === 'email') return 'An account already exists with this email';
  if (field === 'phone') return 'An account already exists with this phone number';
  return 'An account already exists with these details';
};

userSchema.statics.checkPhoneDuplicates = async function () {
  const dupes = await this.aggregate([
    { $match: { phone: { $nin: [null, ''] } } },
    { $group: { _id: '$phone', count: { $sum: 1 }, names: { $push: '$name' } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  return dupes;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.normalizePhone = normalizePhone;