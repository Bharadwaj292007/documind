const AppError = require('../utils/AppError');

/**
 * validate({ body, params, query }) - each value is a Zod schema.
 * Parses and replaces req.body/params/query with the validated data.
 */
function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) req.query = schemas.query.parse(req.query);
      next();
    } catch (err) {
      const message = err.errors
        ? err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ')
        : err.message;
      next(new AppError('VALIDATION_ERROR', message, 400));
    }
  };
}

module.exports = validate;
