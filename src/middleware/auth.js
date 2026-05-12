const jwt = require('jsonwebtoken');
const User = require('../models/User');

// =====================
// Protect — لازم تكون logged in (للـ users العاديين)
// =====================
const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // لو الـ token بتاع الـ admin (hardcoded)
    if (decoded.id === 'admin' && decoded.role === 'admin') {
      req.user = { _id: 'admin', role: 'admin', email: decoded.email, fullName: 'Admin' };
      return next();
    }

    // لو user عادي — نجيبه من الـ DB
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    next();
  } catch (error) {
    res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

// =====================
// isAdmin — لازم تكون admin
// =====================
const isAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Not authorized, admin only' });
  }
  next();
};

module.exports = { protect, isAdmin };
