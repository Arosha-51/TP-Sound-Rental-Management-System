const mongoose = require('mongoose');

// ===== EQUIPMENT MODEL =====
// Catalog item definition (matching the rented items on rental contracts,
// e.g. EQ-006 Yamaha Electronic Keyboard at LKR 5,000/day). The daily rate
// feeds the booking fee calculation and the securityDeposit is the
// refundable amount collected at check-out.
const equipmentSchema = new mongoose.Schema({
  equipmentCode: {
    type: String,
    unique: true,
  },
  name: {
    type: String,
    required: [true, 'Equipment name is required'],
    trim: true,
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'Guitars & Basses',
      'Keyboards & Synth',
      'Drums & Percussion',
      'PA & Lighting',
    ],
  },
  dailyRate: {
    type: Number,
    required: [true, 'Daily rate is required'],
    min: 0,
  },
  securityDeposit: {
    type: Number,
    default: 5000,
    min: 0,
  },
  status: {
    type: String,
    enum: ['Available', 'Rented', 'Maintenance'],
    default: 'Available',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

// ===== CODE AUTO-GENERATION =====
// Generates the equipment code (e.g. EQ-009) the first time an item is
// saved if one wasn't supplied. Codes are zero-padded and derived from the
// current document count, as seen throughout the catalog and contracts.
equipmentSchema.pre('save', async function() {
  if (!this.equipmentCode) {
    const count = await mongoose.model('Equipment').countDocuments();
    this.equipmentCode = `EQ-${String(count + 1).padStart(3, '0')}`;
  }
});

module.exports = mongoose.model('Equipment', equipmentSchema);