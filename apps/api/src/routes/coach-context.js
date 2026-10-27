import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireConsent } from '../middleware/consent.js';
import { assembleUserPromptContext, updateContextSources, CONTEXT_TYPES } from '../ai/context.js';
import { getUserDailyUsage } from '../ai/quota.js';

const router = Router();

const putContextSchema = z.object({
  sources: z.array(
    z.object({
      type: z.enum(['workouts', 'measurements', 'readiness', 'health_profile', 'injuries']),
      enabled: z.boolean()
    })
  )
});

/**
 * GET /coach/context
 * Returns current context sources, preview of the next request prompt data, and daily usage.
 */
router.get('/', requireAuth, requireConsent('ai_coach'), async (req, res, next) => {
  try {
    const { sources, preview } = await assembleUserPromptContext(req.user.id);
    const usage = await getUserDailyUsage(req.user.id);

    return res.status(200).json({
      sources,
      preview,
      usageToday: {
        messages: usage.messages,
        limit: usage.limit
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /coach/context
 * Updates user consent toggles for AI context sources.
 */
router.put('/', requireAuth, requireConsent('ai_coach'), async (req, res, next) => {
  try {
    const parsed = putContextSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        code: 'VALIDATION_FAILED',
        message: 'Invalid context sources input',
        errors: parsed.error.format()
      });
    }

    await updateContextSources(req.user.id, parsed.data.sources);
    const { sources, preview } = await assembleUserPromptContext(req.user.id);
    const usage = await getUserDailyUsage(req.user.id);

    return res.status(200).json({
      sources,
      preview,
      usageToday: {
        messages: usage.messages,
        limit: usage.limit
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
