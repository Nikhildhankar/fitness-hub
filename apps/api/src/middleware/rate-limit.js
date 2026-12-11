import { logger } from '../logger/logger.js';

/**
 * In-memory sliding-window rate limiter (SECURITY S-16, S-40, S-41).
 * Tracks request timestamps per key within a sliding time window.
 */
class SlidingWindowRateLimiter {
  constructor() {
    this.hits = new Map();
    // Periodically clean up expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  cleanup() {
    const now = Date.now();
    for (const [key, records] of this.hits.entries()) {
      const valid = records.filter((ts) => ts > now - 3600 * 1000);
      if (valid.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, valid);
      }
    }
  }

  isLimited(key, maxRequests, windowMs) {
    const now = Date.now();
    const windowStart = now - windowMs;
    const timestamps = this.hits.get(key) || [];
    const valid = timestamps.filter((ts) => ts > windowStart);

    if (valid.length >= maxRequests) {
      const oldestValid = valid[0];
      const retryAfterSeconds = Math.ceil((oldestValid + windowMs - now) / 1000);
      return {
        limited: true,
        retryAfter: Math.max(1, retryAfterSeconds),
        remaining: 0,
        total: maxRequests,
      };
    }

    valid.push(now);
    this.hits.set(key, valid);
    return {
      limited: false,
      retryAfter: 0,
      remaining: maxRequests - valid.length,
      total: maxRequests,
    };
  }

  recordFailure(key, _windowMs) {
    const now = Date.now();
    const timestamps = this.hits.get(key) || [];
    timestamps.push(now);
    this.hits.set(key, timestamps);
  }

  reset(key) {
    this.hits.delete(key);
  }
}

export const globalLimiter = new SlidingWindowRateLimiter();

/**
 * Creates an Express rate-limiting middleware.
 *
 * @param {Object} options
 * @param {string} options.name - Limiter identifier
 * @param {number} options.max - Maximum allowed requests in window
 * @param {number} options.windowMs - Sliding window in milliseconds
 * @param {Function} [options.keyGenerator] - Function generating tracking key from req
 */
export function createRateLimiter({
  name = 'default',
  max = 100,
  windowMs = 60 * 1000,
  keyGenerator = (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown',
}) {
  return (req, res, next) => {
    // Skip rate-limiting in test environment unless explicitly testing rate limits
    if (process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit']) {
      return next();
    }

    const key = `${name}:${keyGenerator(req)}`;
    const result = globalLimiter.isLimited(key, max, windowMs);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', result.remaining);

    if (result.limited) {
      res.setHeader('Retry-After', result.retryAfter);
      logger.warn({ key, name, retryAfter: result.retryAfter }, 'Rate limit exceeded');
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        retryAfter: result.retryAfter,
      });
    }

    next();
  };
}

// Pre-configured rate limiters per SECURITY S-16, S-40
export const loginLimiter = createRateLimiter({
  name: 'login',
  max: 10, // 10 attempts per IP/email combo per 15 min
  windowMs: 15 * 60 * 1000,
  keyGenerator: (req) => `${req.body?.email || 'anonymous'}:${req.ip || 'ip'}`,
});

export const registerLimiter = createRateLimiter({
  name: 'register',
  max: 5, // 5 sign-ups per hour per IP (S-40)
  windowMs: 60 * 60 * 1000,
  keyGenerator: (req) => req.ip || 'ip',
});

export const forgotPasswordLimiter = createRateLimiter({
  name: 'forgot_password',
  max: 3, // 3 per hour per email (S-40)
  windowMs: 60 * 60 * 1000,
  keyGenerator: (req) => `${req.body?.email || 'anon'}:${req.ip || 'ip'}`,
});

export const resendVerificationLimiter = createRateLimiter({
  name: 'resend_verification',
  max: 3, // 3 per hour per email (S-40)
  windowMs: 60 * 60 * 1000,
  keyGenerator: (req) => `${req.body?.email || 'anon'}:${req.ip || 'ip'}`,
});

export const loginIpLimiter = createRateLimiter({
  name: 'login_ip',
  max: 30, // Prevent password spraying across many emails from one IP
  windowMs: 15 * 60 * 1000,
  keyGenerator: (req) => req.ip || 'ip',
});

export const totpVerifyLimiter = createRateLimiter({
  name: 'totp_verify',
  max: 5, // 5 attempts per 15 min per userId:ip (S-15, S-40)
  windowMs: 15 * 60 * 1000,
  keyGenerator: (req) => `${req.body?.userId || 'anon'}:${req.ip || 'ip'}`,
});

export const sensitiveAuthLimiter = createRateLimiter({
  name: 'sensitive_auth',
  max: 10, // 10 attempts per 15 min per user/IP for password/token checks
  windowMs: 15 * 60 * 1000,
  keyGenerator: (req) => `${req.user?.id || req.ip || 'ip'}`,
});

export const photoUploadLimiter = createRateLimiter({
  name: 'photo_upload',
  max: 30, // 30/day/user (SECURITY S-40)
  windowMs: 24 * 60 * 60 * 1000,
  keyGenerator: (req) => req.user?.id || req.ip || 'ip',
});
