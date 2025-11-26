const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');

function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

function createToken(payload, secret) {
  return jwt.sign(payload, secret, { expiresIn: '7d' });
}

function authMiddleware(secret, roles = []) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Missing auth token' });
    }
    try {
      const decoded = jwt.verify(token, secret);
      if (roles.length && !roles.includes(decoded.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }
      req.user = decoded;
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  };
}

const signupValidators = [
  body('username').isString().trim().isLength({ min: 3, max: 24 }).escape(),
  body('password').isString().isLength({ min: 8, max: 64 }),
];

const loginValidators = [
  body('username').isString().trim().isLength({ min: 3, max: 24 }),
  body('password').isString().isLength({ min: 8, max: 64 }),
];

function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  return null;
}

module.exports = {
  hashPassword,
  verifyPassword,
  createToken,
  authMiddleware,
  signupValidators,
  loginValidators,
  handleValidationErrors,
};
