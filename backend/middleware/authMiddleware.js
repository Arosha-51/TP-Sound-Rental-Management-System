const jwt = require('jsonwebtoken');
const User = require('../models/User');

// @desc    Protect routes — verify JWT from Authorization header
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
    res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

module.exports = { protect };