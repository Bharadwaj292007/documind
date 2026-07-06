const bcrypt = require('bcrypt');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const AppError = require('../utils/AppError');
const {
  signAccessToken,
  generateRefreshTokenValue,
  refreshExpiryDate,
} = require('../utils/tokens');

const SALT_ROUNDS = 10;
const REFRESH_COOKIE_NAME = 'documind_refresh';

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

async function issueTokenPair(res, user) {
  const accessToken = signAccessToken(user);
  const refreshValue = generateRefreshTokenValue();

  await RefreshToken.create({
    userId: user._id,
    token: refreshValue,
    expiresAt: refreshExpiryDate(),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshValue, refreshCookieOptions());
  return accessToken;
}

async function register(req, res, next) {
  try {
    const { email, password, name } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('EMAIL_TAKEN', 'An account with that email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ email, passwordHash, name });

    const accessToken = await issueTokenPair(res, user);
    res.status(201).json({ user: user.toJSON(), accessToken });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const accessToken = await issueTokenPair(res, user);
    res.json({ user: user.toJSON(), accessToken });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!token) {
      throw new AppError('UNAUTHORIZED', 'No refresh token provided', 401);
    }

    const stored = await RefreshToken.findOne({ token });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      throw new AppError('UNAUTHORIZED', 'Refresh token is invalid or expired', 401);
    }

    const user = await User.findById(stored.userId);
    if (!user) {
      throw new AppError('UNAUTHORIZED', 'User no longer exists', 401);
    }

    // Rotate: revoke the old token, issue a new pair.
    stored.revoked = true;
    await stored.save();

    const accessToken = await issueTokenPair(res, user);
    res.json({ user: user.toJSON(), accessToken });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (token) {
      await RefreshToken.updateOne({ token }, { revoked: true });
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, REFRESH_COOKIE_NAME };
