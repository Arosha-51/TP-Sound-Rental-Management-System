const jwt = require('jsonwebtoken');
const User = require('../models/User');

// ===== JWT PROTECTION MIDDLEWARE =====
// Verifies the JWT from the Authorization header ("Bearer <token>") and
// attaches the user document to req.user. Place before any private route
// so controllers can rely on an authenticated user being present.
const protect = async (req, res, next) => {
  try {
    let token = req.headers.authorization;

    // Extract the token from the "Bearer <token>" header format
    if (token && token.startsWith('Bearer ')) {
      token = token.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }

    // Verify the token and load the matching user, excluding the password
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Not authorized, user not found' });
    }

    req.user = user; // exposed to controllers as req.user
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired, please log in again' });
    }
    // JsonWebTokenError (invalid signature / malformed) → generic message
    res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

// ===== ADMIN-ONLY GATE =====
// Use immediately after protect, e.g.:
// router.delete('/:id', protect, adminOnly, deleteEquipment)
// Only accounts with the 'proprietor' role may proceed through this gate.
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'proprietor') {
    return next();
  }
  res.status(403).json({ message: 'Access denied. Proprietor account required.' });
};

module.exports = { protect, adminOnly };