import crypto from 'node:crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Validates session-bound CSRF token on state-changing HTTP requests (SECURITY S-17).
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Only enforce CSRF on authenticated sessions with a session record
  if (!req.session || !req.session.csrfHash) {
    return next();
  }

  const tokenHeader = req.headers['x-csrf-token'];
  if (!tokenHeader || typeof tokenHeader !== 'string') {
    return res.status(403).json({
      code: 'CSRF_MISSING',
      message: 'Missing X-CSRF-Token header on state-changing request'
    });
  }

  const providedHash = crypto.createHash('sha256').update(tokenHeader).digest();

  if (
    providedHash.length !== req.session.csrfHash.length ||
    !crypto.timingSafeEqual(providedHash, req.session.csrfHash)
  ) {
    return res.status(403).json({
      code: 'CSRF_INVALID',
      message: 'Invalid or expired CSRF token'
    });
  }

  next();
}
