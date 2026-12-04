const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ===== PHONE NORMALIZER =====
// Canonical storage format is 07XXXXXXXX (local, 10 digits, leading zero).
// Accepts and converts:
//   0771234567      -> 0771234567 (already canonical)
//   +94771234567    -> 0771234567
//   94771234567     -> 0771234567
//   771234567       -> 0771234567 (9-digit input without country code)
const normalizePhone = (phone) => {
  if (!phone || typeof phone !== 'string') return phone; // guard: undefined/null/object safe
  let p = phone.replace(/[\s\-()+]/g, '');

  if (p.startsWith('+94')) {
    p = '0' + p.slice(3); // +94 771234567 -> 0771234567
  } else if (p.startsWith('94') && p.length === 11) {
    p = '0' + p.slice(2); // 94 771234567  -> 0771234567
  } else if (p.startsWith('0')) {
    // Already local: collapse multiple leading zeros just in case (e.g. +94 07...)
    p = '0' + p.replace(/^0+/, '');
  } else if (/^[1-9]\d{8}$/.test(p)) {
    p = '0' + p; // 9-digit input like 771234567 -> 0771234567
  }

  return p;
};

// ===== USER SCHEMA =====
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

    // Phone is ALWAYS stored in the canonical 07XXXXXXXX format.
    // The pre-save hook normalizes variants (+94/9-digit) before validation runs,
    // so the validator only ever sees the canonical format.
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      validate: {
        validator: function (v) {
          return /^0\d{9}$/.test(v);
        },
        message: 'Invalid phone number format (use 07XXXXXXXX)',
      },
    },

    // NIC is mandatory for customers (used on rental contracts) but not for
    // the proprietor account. Accepts old (9 digits + V/X) and new (12 digit) formats.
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

    // Per-user notification settings; email alerts can be toggled off
    notificationPrefs: {
      emailAlerts: {
        type: Boolean,
        default: true, // enabled by default
      },
    },
  },
  {
    timestamps: true,
  }
);

// ===== PRE-SAVE HOOK =====
// Single merged hook that runs before every save: it normalizes the phone
// number and hashes the password with bcrypt. Both steps are guarded by
// isModified so untouched fields are never re-processed.
userSchema.pre('save', async function () {
  // --- Phone normalization (strip +94 / collapse zeros -> canonical 07XXXXXXXX) ---
  if (this.isModified('phone') && this.phone && typeof this.phone === 'string') {
    this.phone = normalizePhone(this.phone);
  }

  // --- Password hashing ---
  if (this.isModified('password') && this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

// ===== PRE-FINDONE HOOK =====
// Rewrites the phone number in findOne queries to the normalized canonical
// format, so a login lookup using +94... still matches the stored 07...
// document. Failures are logged instead of thrown to avoid breaking the query.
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

// ===== PASSWORD COMPARE =====
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!enteredPassword || !this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

// ===== DUPLICATE (E11000) ERROR HELPERS =====
// Maps MongoDB duplicate-key errors to user-friendly messages based on
// which field collided, plus an aggregate that audits existing duplicate
// phone records in the collection.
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