const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');

dotenv.config();
const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));

// ✅ Body parser — 5MB limit (Profile eken base64 profile images walata)
app.use(express.json({ limit: '5mb' }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log(err));

// ---------- Routes ----------
app.use('/api/equipment', require('./routes/equipmentRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 🆕 Auth routes (register / login / send-otp / verify-otp)
app.use('/api/auth', require('./routes/authRoutes'));

// 🆕 User routes (profile GET/PUT/DELETE + password change)
app.use('/api/users', require('./routes/userRoutes'));

// ---------- Test Route ----------
app.get('/', (req, res) => res.send('API is running...'));

// ---------- Server Start ----------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
