/**
 * Protection against NoSQL operator injection ({"$gt": ""}, "a.b" paths, prototype pollution).
 * - body: dangerous keys are removed
 * - query/params: the request is rejected
 */
const DANGEROUS = (key) => key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype';

function clean(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  for (const key of Object.keys(value)) {
    if (DANGEROUS(key)) delete value[key];
    else value[key] = clean(value[key], depth + 1);
  }
  return value;
}

function hasDangerous(obj) {
  return obj && typeof obj === 'object' && Object.keys(obj).some((k) => DANGEROUS(k) || /\[\$|\.\$/.test(k) || hasDangerous(obj[k]));
}

function sanitize(req, res, next) {
  if (req.body && typeof req.body === 'object') clean(req.body);
  if (hasDangerous(req.query) || hasDangerous(req.params)) {
    return res.status(400).json({ error: 'Invalid characters in request' });
  }
  next();
}

module.exports = { sanitize };
