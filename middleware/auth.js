const jwt = require('jsonwebtoken');

const auth = {
  verifyToken: (req, res, next) => {
    const token = req.cookies.token || req.headers['authorization'];
    
    if (!token) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    try {
      const decoded = jwt.verify(token.replace('Bearer ', ''), process.env.JWT_SECRET || 'hacker-secret-key');
      req.userId = decoded.userId;
      next();
    } catch (error) {
      res.status(400).json({ message: 'Invalid token.' });
    }
  },

  generateToken: (userId) => {
    return jwt.sign(
      { userId },
      process.env.JWT_SECRET || 'hacker-secret-key',
      { expiresIn: '24h' }
    );
  }
};

module.exports = auth;