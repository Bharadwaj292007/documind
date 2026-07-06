const { verifyAccessToken } = require('../utils/tokens');
const AppError = require('../utils/AppError');

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('UNAUTHORIZED', 'Missing or malformed Authorization header', 401));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email };
    return next();
  } catch (err) {
    return next(new AppError('UNAUTHORIZED', 'Invalid or expired access token', 401));
  }
}

module.exports = { requireAuth };
