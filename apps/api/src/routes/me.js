import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const userPatchSchema = z.object({
  displayName: z.string().max(80).optional(),
  timezone: z.string().max(64).optional(),
  locale: z.enum(['en', 'hi']).optional(),
  weekStartsOn: z.number().int().min(0).max(6).optional(),
  goal: z.string().max(200).optional().nullable(),
  experience: z.enum(['beginner', 'intermediate', 'advanced']).optional().nullable(),
  equipment: z.array(z.string().max(40)).max(30).optional(),
  maxSessionsPerWeek: z.number().int().min(1).max(14).optional().nullable(),
  mindsetMode: z.boolean().optional()
});

/**
 * Helper to fetch complete UserMe object for the authenticated user.
 */
export async function getUserMe(userId) {
  const { rows } = await pool.query(
    `SELECT 
       id,
       email,
       email_verified_at,
       display_name,
       timezone,
       locale,
       week_starts_on,
       goal,
       experience,
       equipment,
       max_sessions_per_week,
       mindset_mode,
       role,
       totp_enabled,
       created_at
     FROM users
     WHERE id = $1 AND deleted_at IS NULL`,
    [userId]
  );

  if (rows.length === 0) {
    return null;
  }

  const r = rows[0];
  return {
    id: r.id,
    email: r.email,
    emailVerified: r.email_verified_at !== null,
    displayName: r.display_name,
    timezone: r.timezone,
    locale: r.locale,
    weekStartsOn: r.week_starts_on,
    goal: r.goal,
    experience: r.experience,
    equipment: r.equipment || [],
    maxSessionsPerWeek: r.max_sessions_per_week,
    mindsetMode: Boolean(r.mindset_mode),
    role: r.role,
    totpEnabled: Boolean(r.totp_enabled),
    createdAt: r.created_at.toISOString()
  };
}

export const getSystemFlags = () => ({
  ai_coach: process.env.ENABLE_AI_COACH === 'true',
  daily_weight: false,
  body_map: false,
  red_flag: true,
  pain_stop: true,
  flare_up: true
});

/**
 * GET /api/v1/me/flags
 * Returns current feature and safety flags (PRD Section 3, Brief Section 7).
 */
router.get('/flags', requireAuth, async (_req, res) => {
  return res.status(200).json(getSystemFlags());
});

/**
 * GET /api/v1/me
 * Returns the current authenticated user's profile and preferences.
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userMe = await getUserMe(req.user.id);
    if (!userMe) {
      return res.status(404).json({
        code: 'NOT_FOUND',
        message: 'User profile not found'
      });
    }
    return res.status(200).json(userMe);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/me
 * Updates profile preferences including mindsetMode.
 */
router.patch('/', requireAuth, async (req, res, next) => {
  try {
    const body = userPatchSchema.parse(req.body);

    const updateFields = [];
    const values = [];
    let idx = 1;

    if (body.displayName !== undefined) {
      updateFields.push(`display_name = $${idx++}`);
      values.push(body.displayName);
    }
    if (body.timezone !== undefined) {
      updateFields.push(`timezone = $${idx++}`);
      values.push(body.timezone);
    }
    if (body.locale !== undefined) {
      updateFields.push(`locale = $${idx++}`);
      values.push(body.locale);
    }
    if (body.weekStartsOn !== undefined) {
      updateFields.push(`week_starts_on = $${idx++}`);
      values.push(body.weekStartsOn);
    }
    if (body.goal !== undefined) {
      updateFields.push(`goal = $${idx++}`);
      values.push(body.goal);
    }
    if (body.experience !== undefined) {
      updateFields.push(`experience = $${idx++}`);
      values.push(body.experience);
    }
    if (body.equipment !== undefined) {
      updateFields.push(`equipment = $${idx++}`);
      values.push(body.equipment);
    }
    if (body.maxSessionsPerWeek !== undefined) {
      updateFields.push(`max_sessions_per_week = $${idx++}`);
      values.push(body.maxSessionsPerWeek);
    }
    if (body.mindsetMode !== undefined) {
      updateFields.push(`mindset_mode = $${idx++}`);
      values.push(body.mindsetMode);
    }

    if (updateFields.length > 0) {
      values.push(req.user.id);
      await pool.query(
        `UPDATE users
         SET ${updateFields.join(', ')}
         WHERE id = $${idx} AND deleted_at IS NULL`,
        values
      );
    }

    const updatedUser = await getUserMe(req.user.id);
    return res.status(200).json(updatedUser);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid profile update parameters',
        errors: err.errors
      });
    }
    next(err);
  }
});

export default router;
