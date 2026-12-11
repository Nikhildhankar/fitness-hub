import crypto from 'node:crypto';
import { config } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Validates session-bound CSRF token or pre-flight double-submit cookie on state-changing HTTP requests (SECURITY S-17).
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // 1. Origin / Referer validation for state-changing requests
  const origin = req.headers.origin;
  if (origin) {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    const configuredOrigins = String(config.WEB_ORIGIN || '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const renderExternalUrl = process.env.RENDER_EXTERNAL_URL
      ? process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, '')
      : null;
    const hostHeader = req.get('host');
    const sameOriginUrl = hostHeader ? `${req.protocol}://${hostHeader}` : null;

    const isAllowedOrigin =
      configuredOrigins.includes(normalizedOrigin) ||
      (renderExternalUrl && normalizedOrigin === renderExternalUrl) ||
      (sameOriginUrl && normalizedOrigin === sameOriginUrl) ||
      (config.NODE_ENV !== 'production' &&
        (normalizedOrigin.startsWith('http://localhost:') ||
          normalizedOrigin.startsWith('http://127.0.0.1:')));

    if (!isAllowedOrigin) {
      return res.status(403).json({
        code: 'CSRF_ORIGIN_INVALID',
        message: 'Origin header does not match authorized origin'
      });
    }
  }

  // 2. CSRF Token Validation
  const tokenHeader = req.headers['x-csrf-token'];

  // Case A: Authenticated session
  if (req.session?.csrfHash) {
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

    return next();
  }

  // Case B: Unauthenticated state-changing request (login, register, forgot-password, etc.)
  // Pre-flight double-submit cookie check
  const cookieToken = req.cookies?.csrf_token;
  if (!tokenHeader && !cookieToken) {
    // In test environment when not explicitly testing CSRF, allow fallback if no auth session
    if (config.NODE_ENV === 'test' && !req.headers['x-test-csrf-strict']) {
      return next();
    }
    return res.status(403).json({
      code: 'CSRF_MISSING',
      message: 'Missing CSRF token (fetch /api/v1/auth/csrf before state-changing requests)'
    });
  }

  if (!tokenHeader || !cookieToken) {
    return res.status(403).json({
      code: 'CSRF_MISSING',
      message: 'Both X-CSRF-Token header and csrf_token cookie are required'
    });
  }

  if (
    tokenHeader.length !== cookieToken.length ||
    !crypto.timingSafeEqual(Buffer.from(tokenHeader), Buffer.from(cookieToken))
  ) {
    return res.status(403).json({
      code: 'CSRF_INVALID',
      message: 'CSRF token header does not match cookie'
    });
  }

  next();
}
