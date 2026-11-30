const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Define the User Schema
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6
  },
  role: {
    type: String,
    enum: ['customer', 'proprietor'],
    default: 'customer'
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required']
  },
  nic: {
    type: String,
    required: function() { return this.role === 'customer'; }
  },
  // ⭐ NEW — Email OTP verification status
  isVerified: {
    type: Boolean,
    default: false
  },
  // Profile page fields
  address: {
    type: String,
    default: ''
  },
  profileImage: {
    type: String, // base64 data URL string
    default: null
  }
}, {
  timestamps: true
});

// Pre-save middleware to hash password
userSchema.pre('save', async function() {
  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);