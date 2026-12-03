const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const sanitizeValue = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (BLOCKED_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        continue;
      }
      const sanitizedChild = sanitizeValue(val);
      if (
        sanitizedChild &&
        typeof sanitizedChild === 'object' &&
        !Array.isArray(sanitizedChild) &&
        Object.keys(sanitizedChild).length === 0
      ) {
        continue;
      }
      clean[key] = sanitizedChild;
    }
    return clean;
  }
  return value;
};

/**
 * Strips MongoDB operator keys ($..., a.b) and prototype pollution keys
 * from incoming request body, query, and params.
 */
export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
};
