const { badRequest } = require('../utils/AppError');

/**
 * Validates req.body / req.query / req.params with zod schemas.
 * Parsed (typed, trimmed, stripped) values are stored on req.body, req.q and req.p.
 */
const validate = (schemas) => (req, res, next) => {
  for (const [key, schema] of Object.entries(schemas)) {
    const source = key === 'query' ? req.query : key === 'params' ? req.params : req.body ?? {};
    const result = schema.safeParse(source);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join('.');
      return next(badRequest(field ? `${field}: ${issue.message}` : issue.message, result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))));
    }
    if (key === 'body') req.body = result.data;
    if (key === 'query') req.q = result.data;
    if (key === 'params') req.p = result.data;
  }
  next();
};

module.exports = { validate };
