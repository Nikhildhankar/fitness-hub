import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';

const router = Router();

const timePattern = /^[0-2][0-9]:[0-5][0-9]$/;

const reminderSettingSchema = z.object({
  kind: z.enum(['workout', 'check_in', 'rehab']),
  enabled: z.boolean(),
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  atLocal: z.string().regex(timePattern).optional().nullable(),
  quietStart: z.string().regex(timePattern).optional().nullable(),
  quietEnd: z.string().regex(timePattern).optional().nullable(),
  channel: z.enum(['email', 'web_push']).default('email')
});

const putRemindersSchema = z.array(reminderSettingSchema).max(3);

function formatTime(val) {
  if (!val) return undefined;
  const str = String(val);
  return str.length >= 5 ? str.slice(0, 5) : str;
}

/**
 * GET /api/v1/reminders
 * List reminder settings for user (requires reminders consent)
 */
router.get(
  ['/', '/reminders'],
  requireAuth,
  requireConsent('reminders'),
  async (req, res, next) => {
    try {
      const userId = req.user.id;

      const { rows } = await pool.query(
        `SELECT kind, enabled, weekdays, at_local::text AS at_local,
              quiet_start::text AS quiet_start, quiet_end::text AS quiet_end, channel
       FROM reminder_settings
       WHERE user_id = $1
       ORDER BY kind ASC`,
        [userId]
      );

      const formatted = rows.map((r) => ({
        kind: r.kind,
        enabled: r.enabled,
        weekdays: r.weekdays || [],
        atLocal: formatTime(r.at_local),
        quietStart: formatTime(r.quiet_start),
        quietEnd: formatTime(r.quiet_end),
        channel: r.channel
      }));

      return res.status(200).json(formatted);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/v1/reminders
 * Replace reminder settings (requires reminders consent)
 */
router.put(
  ['/', '/reminders'],
  requireAuth,
  requireConsent('reminders'),
  async (req, res, next) => {
    try {
      const parsed = putRemindersSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          code: 'VALIDATION_FAILED',
          message: 'Invalid reminder settings',
          errors: parsed.error.format()
        });
      }

      const items = parsed.data;
      const userId = req.user.id;

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Clear existing settings
        await client.query(`DELETE FROM reminder_settings WHERE user_id = $1`, [userId]);

        // Insert new settings
        for (const item of items) {
          await client.query(
            `INSERT INTO reminder_settings
             (user_id, kind, enabled, weekdays, at_local, quiet_start, quiet_end, channel)
           VALUES
             ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              userId,
              item.kind,
              item.enabled,
              item.weekdays || [],
              item.atLocal || null,
              item.quietStart || null,
              item.quietEnd || null,
              item.channel || 'email'
            ]
          );
        }

        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }

      // Re-fetch and return updated items
      const { rows } = await pool.query(
        `SELECT kind, enabled, weekdays, at_local::text AS at_local,
              quiet_start::text AS quiet_start, quiet_end::text AS quiet_end, channel
       FROM reminder_settings
       WHERE user_id = $1
       ORDER BY kind ASC`,
        [userId]
      );

      const formatted = rows.map((r) => ({
        kind: r.kind,
        enabled: r.enabled,
        weekdays: r.weekdays || [],
        atLocal: formatTime(r.at_local),
        quietStart: formatTime(r.quiet_start),
        quietEnd: formatTime(r.quiet_end),
        channel: r.channel
      }));

      return res.status(200).json(formatted);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
