const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');

dotenv.config();
const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));

// ✅ Body parser — 5MB (base64 profile images walata)
app.use(express.json({ limit: '5mb' }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log(err));

// ---------- Routes ----------
app.use('/api/equipment', require('./routes/equipmentRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Auth routes (register / login / send-otp / verify-otp)
app.use('/api/auth', require('./routes/authRoutes'));

// User routes (profile CRUD + password + photo)
// 🔄 Denna共用 instance ekak — require cache eken ekma file eka load wei
const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);

// 🆕 Customer Directory alias — frontend eken GET /api/customers
// userRoutes.js eke route eka ['/', '/customers']widihata cover kala nisa
// meka hari yanne:
//   GET /api/customers         → mount(/api/customers) + route(/)       ✅
//   GET /api/users/customers   → mount(/api/users)     + route(/customers) ✅
app.use('/api/customers', userRoutes);

// Notification routes
app.use('/api/notifications', require('./routes/notificationRoutes'));

// ---------- Test Route ----------
app.get('/', (req, res) => res.send('API is running...'));

// ---------- Server Start ----------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));