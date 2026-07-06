const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), email: user.email }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret);
}

function generateRefreshTokenValue() {
  return crypto.randomBytes(48).toString('hex');
}

function refreshExpiryDate() {
  const ms = parseDurationMs(env.jwtRefreshExpiresIn);
  return new Date(Date.now() + ms);
}

// Minimal duration parser for strings like "15m", "7d", "1h".
function parseDurationMs(str) {
  const match = /^(\d+)([smhd])$/.exec(str);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = parseInt(match[1], 10);
  const unit = match[2];
  const unitMs = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * unitMs[unit];
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshTokenValue,
  refreshExpiryDate,
};
