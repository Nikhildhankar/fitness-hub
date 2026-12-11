import { pool } from '../db/db.js';
import { logger } from '../logger/logger.js';

/**
 * 24-Month Content Review Expiry Worker (REHAB-13, H9, S-12)
 *
 * Any published protocol or red-flag safety rule that has not been reviewed
 * within 24 months is automatically retired and hidden from users.
 */
export async function runContentExpiryCheck(client = pool) {
  logger.info('Starting 24-month clinical content review expiry check...');

  // 1. Retire unreviewed rehab protocols past 24 months
  const expiredProtocolsRes = await client.query(
    `UPDATE rehab_protocols
     SET status = 'retired'
     WHERE status = 'published'
       AND reviewed_on < (CURRENT_DATE - INTERVAL '24 months')
     RETURNING id, slug, title, reviewed_on`
  );

  // 2. Retire unreviewed red flag safety rules past 24 months
  const expiredRulesRes = await client.query(
    `UPDATE red_flag_rules
     SET status = 'retired'
     WHERE status = 'published'
       AND reviewed_on < (CURRENT_DATE - INTERVAL '24 months')
     RETURNING id, urgency, reviewed_on`
  );

  const retiredProtocols = expiredProtocolsRes.rows;
  const retiredRules = expiredRulesRes.rows;
  const totalRetired = retiredProtocols.length + retiredRules.length;

  if (totalRetired > 0) {
    logger.warn(
      {
        retiredProtocolsCount: retiredProtocols.length,
        retiredRulesCount: retiredRules.length,
        protocols: retiredProtocols.map((p) => ({ slug: p.slug, reviewedOn: p.reviewed_on }))
      },
      'Retired clinical content exceeding 24-month review threshold'
    );
  } else {
    logger.info('All published clinical content is up to date within 24-month review window.');
  }

  return {
    retiredProtocols,
    retiredRules,
    totalRetired
  };
}

// Standalone execution support
if (process.argv[1] && process.argv[1].endsWith('content-expiry.js')) {
  runContentExpiryCheck()
    .then((result) => {
      console.log(`Content expiry check complete. Retired ${result.totalRetired} items.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Content expiry check failed:', err);
      process.exit(1);
    });
}
