const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit: env.isTest ? Number(process.env.TEST_RATE_LIMIT) || 10000 : limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
  });

module.exports = {
  apiLimiter: make(60 * 1000, 600, 'Too many requests, please slow down'),
  authLimiter: make(15 * 60 * 1000, 30, 'Too many attempts. Please try again in 15 minutes'),
  uploadLimiter: make(60 * 1000, 40, 'Too many uploads, please wait a moment'),
};
