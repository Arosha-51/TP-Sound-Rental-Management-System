const jwt = require('jsonwebtoken');
const User = require('../models/User');

// ============================================
// @desc Protect routes — verify JWT from Authorization header
// Header format: "Authorization: Bearer <token>"
// @access Private routes වලට කලින් use කරන්න
// ============================================
const protect = async (req, res, next) => {
  try {
    let token = req.headers.authorization;

    // "Bearer <token>" format එකෙන් token එක extract කරගන්න
    if (token && token.startsWith('Bearer ')) {
      token = token.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }

    // Token එක verify කරලා user ගෙන්නනවා
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Not authorized, user not found' });
    }

    req.user = user; // controller එකට req.user විදිහට available
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired, please log in again' });
    }
    // JsonWebTokenError (invalid signature / malformed) → generic message
    res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

// ============================================
// 🆕 @desc Proprietor/Admin-only routes වලට protect එකට පස්සේ use කරන්න
// @access උදා: router.delete('/:id', protect, adminOnly, deleteEquipment)
// ============================================
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'proprietor') {
    return next();
  }
  res.status(403).json({ message: 'Access denied. Proprietor account required.' });
};

module.exports = { protect, adminOnly };