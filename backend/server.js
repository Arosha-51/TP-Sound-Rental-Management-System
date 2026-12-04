const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');

dotenv.config();
const app = express();

// Serve the React app on localhost:5173 (3000 kept as fallback); allow cookies on cross-origin requests.
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));

// ===== MIDDLEWARE & DATABASE =====
// 5MB limit so base64-encoded profile images can ride through the JSON body.
app.use(express.json({ limit: '5mb' }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log(err));

// ===== ROUTES =====
app.use('/api/equipment', require('./routes/equipmentRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Auth: register / login / send-otp / verify-otp
app.use('/api/auth', require('./routes/authRoutes'));

// Users: profile CRUD, password changes, photo uploads
// Mounted twice (see below) — Node's require cache loads userRoutes.js
// only once, so both mounts share the same router instance.
const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);

// Alias so the frontend can call GET /api/customers directly.
// The /customers path is already covered inside userRoutes.js
// (routes are defined for both '/' and '/customers'), so:
//   GET /api/customers       -> mount(/api/customers) + route('/')        ✔
//   GET /api/users/customers -> mount(/api/users)      + route('/customers') ✔
app.use('/api/customers', userRoutes);

app.use('/api/notifications', require('./routes/notificationRoutes'));

// ===== TEST ROUTE =====
app.get('/', (req, res) => res.send('API is running...'));

// ===== SERVER START =====
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));