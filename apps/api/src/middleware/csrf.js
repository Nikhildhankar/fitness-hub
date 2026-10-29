import crypto from 'node:crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const PUBLIC_AUTH_PATHS = new Set([
  '/api/v1/session/login',
  '/api/v1/session/logout',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-email',
  '/api/v1/auth/resend-verification',
  '/api/v1/totp/verify'
]);

/**
 * Validates session-bound CSRF token on state-changing HTTP requests (SECURITY S-17).
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Normalize path without trailing slashes or query parameters
  const requestPath = (req.originalUrl || req.path || '').split('?')[0].replace(/\/+$/, '');
  const basePath = (req.baseUrl + req.path).split('?')[0].replace(/\/+$/, '');

  // Exempt unauthenticated entrypoints and session termination
  if (
    PUBLIC_AUTH_PATHS.has(requestPath) ||
    PUBLIC_AUTH_PATHS.has(basePath) ||
    PUBLIC_AUTH_PATHS.has(req.path)
  ) {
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
