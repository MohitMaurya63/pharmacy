const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
};

const sanitizeValueInPlace = (value) => {
  if (typeof value === 'string') {
    return value.replace(/\0/g, '');
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = sanitizeValueInPlace(value[i]);
    }
    return value;
  }
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      if (DANGEROUS_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        value[key] = sanitizeValueInPlace(value[key]);
      }
    });
  }
  return value;
};

const sanitizeInputs = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeValueInPlace(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeValueInPlace(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeValueInPlace(req.params);
  }
  next();
};

const createRateLimiter = ({ windowMs, max, message, keyGenerator }) => {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(30000, windowMs));
  if (cleanupTimer.unref) {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator ? keyGenerator(req) : req.ip || req.socket?.remoteAddress || 'unknown';
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return res.status(429).json({
        message: message || 'Too many requests, please try again later.',
      });
    }

    next();
  };
};

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: 'Rate limit exceeded. Please slow down your requests.',
});

module.exports = {
  securityHeaders,
  sanitizeInputs,
  createRateLimiter,
  authRateLimiter,
  apiRateLimiter,
};
