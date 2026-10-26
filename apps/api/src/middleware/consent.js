import { pool } from '../db/db.js';

/**
 * Express middleware that verifies user has active granted consent for a given type.
 * Returns 403 CONSENT_REQUIRED if consent is missing or false.
 *
 * @param {string} consentType - 'health_data', 'media_upload', 'analytics', 'ai_processing'
 */
export function requireConsent(consentType) {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Authentication required'
      });
    }

    try {
      const { rows } = await pool.query(
        `SELECT granted
         FROM consent_ledger
         WHERE user_id = $1 AND type = $2
         ORDER BY at DESC
         LIMIT 1`,
        [req.user.id, consentType]
      );

      const isGranted = rows.length > 0 && rows[0].granted === true;
      if (!isGranted) {
        return res.status(403).json({
          code: 'CONSENT_REQUIRED',
          message: `Active consent for '${consentType}' is required to access this resource`
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
