const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');

dotenv.config();
const app = express();

// ===== CORS CONFIGURATION =====
// Allow cross-origin requests with credentials from local dev and Cloudflare Pages deployments.
app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://pages.dev',
    /\.pages\.dev$/,
  ],
  credentials: true,
}));

// ===== MIDDLEWARE & DATABASE =====
// Increase JSON payload limit to 5MB to support base64-encoded profile images.
app.use(express.json({ limit: '5mb' }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log(err));

// ===== ROUTES =====
app.use('/api/equipment', require('./routes/equipmentRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Authentication routes (register, login, OTP verification)
app.use('/api/auth', require('./routes/authRoutes'));

// User profile management and customer endpoints.
// Mounted under both /api/users and /api/customers to support direct customer queries
// while sharing the same cached router instance.
const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);
app.use('/api/customers', userRoutes);

app.use('/api/notifications', require('./routes/notificationRoutes'));

// ===== TEST ROUTE =====
app.get('/', (req, res) => res.send('API is running...'));

// ===== SERVER START =====
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
