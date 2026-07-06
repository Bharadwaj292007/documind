const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// Keyed by authenticated user id when available, falling back to IP so
// unauthenticated auth routes are still protected.
const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user && req.user.id) || req.ip,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down.' },
    });
  },
});

const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many auth attempts, try again shortly.' },
    });
  },
});

module.exports = { apiLimiter, authLimiter };
