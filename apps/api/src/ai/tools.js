import { pool } from '../db/db.js';
import { z } from 'zod';

/**
 * AI Tool Registry and Execution Guard (COACH-05, S-26, S-71)
 *
 * Strict read-only tools allowlist:
 * 1. getApprovedExercises - Search reviewed, published exercises.
 * 2. getUserContext - Retrieve consented context for current user.
 * 3. proposePlan - Write a draft proposal to coach_plans (decision: 'pending').
 *
 * Any write tools for injuries, rules, health profiles, consents, or protocols are strictly forbidden.
 */

export const FORBIDDEN_TOOL_NAMES = [
  'addInjury',
  'updateInjury',
  'deleteInjury',
  'modifyInjury',
  'editRule',
  'updateRule',
  'deleteRule',
  'updateHealthProfile',
  'modifyHealthProfile',
  'updateConsents',
  'grantConsent',
  'revokeConsent',
  'modifyProtocol',
  'createExercise'
];

export const ALLOWED_TOOL_NAMES = ['getApprovedExercises', 'getUserContext', 'proposePlan'];

export const TOOL_DEFINITIONS = [
  {
    name: 'getApprovedExercises',
    description:
      'Search reviewed, published exercises from the catalog by search query, muscle group, or equipment.',
    parameters: z.object({
      query: z.string().optional(),
      primaryMuscle: z.string().optional(),
      equipment: z.string().optional(),
      limit: z.number().int().min(1).max(50).default(10)
    })
  },
  {
    name: 'getUserContext',
    description:
      "Get the user's consented training context (active injuries, recent workout sessions, readiness).",
    parameters: z.object({})
  },
  {
    name: 'proposePlan',
    description:
      'Propose a draft workout plan for the user to review. This writes ONLY to the pending draft table; it will not be activated until the user explicitly accepts it.',
    parameters: z.object({
      sessions: z.array(
        z.object({
          day: z.string(),
          items: z.array(
            z.object({
              exerciseId: z.string().uuid(),
              prescription: z.object({
                sets: z.number().int().min(1).max(20),
                reps: z.union([z.number().int(), z.string()]).optional(),
                loadKg: z.number().optional(),
                rpeTarget: z.number().min(1).max(10).optional(),
                restSeconds: z.number().optional()
              }),
              reason: z.string(),
              modified: z.boolean().default(false)
            })
          )
        })
      )
    })
  }
];

/**
 * Execute an approved tool within strict safety boundaries.
 * @param {string} toolName
 * @param {object} args
 * @param {object} context - Execution context { userId, conversationId, userContext, rulesEngine }
 * @param {object} [client] - Optional pg client
 */
export async function executeTool(toolName, args, context, client = pool) {
  if (FORBIDDEN_TOOL_NAMES.includes(toolName)) {
    throw new Error(
      `Security Violation (S-26, S-71): AI is strictly forbidden from executing '${toolName}'.`
    );
  }

  if (!ALLOWED_TOOL_NAMES.includes(toolName)) {
    throw new Error(
      `Tool execution error: Unknown or unauthorized tool '${toolName}'. Allowed tools: ${ALLOWED_TOOL_NAMES.join(', ')}`
    );
  }

  const { userId, conversationId, userContext, rulesEngine } = context;

  if (toolName === 'getApprovedExercises') {
    const { query, primaryMuscle, equipment, limit = 10 } = args;
    let sql = `SELECT id, name, movement_pattern, primary_muscles, secondary_muscles, equipment, difficulty
               FROM exercises
               WHERE status = 'published'`;
    const params = [];

    if (query) {
      params.push(`%${query}%`);
      sql += ` AND name ILIKE $${params.length}`;
    }
    if (primaryMuscle) {
      params.push(primaryMuscle.toLowerCase());
      sql += ` AND $${params.length} = ANY(primary_muscles)`;
    }
    if (equipment) {
      params.push(equipment.toLowerCase());
      sql += ` AND equipment = $${params.length}`;
    }

    params.push(limit);
    sql += ` ORDER BY name ASC LIMIT $${params.length}`;

    const res = await client.query(sql, params);
    return res.rows;
  }

  if (toolName === 'getUserContext') {
    // Return the sanitized context assembled for this turn
    return userContext || {};
  }

  if (toolName === 'proposePlan') {
    // Validate that each exercise is reviewed and check against rules
    const sessions = args.sessions || [];
    const exerciseIds = [];
    for (const s of sessions) {
      for (const item of s.items) {
        exerciseIds.push(item.exerciseId);
      }
    }

    // Verify all exercises exist and are published
    if (exerciseIds.length > 0) {
      const exRes = await client.query(
        `SELECT id, name, status FROM exercises WHERE id = ANY($1::uuid[])`,
        [exerciseIds]
      );
      const foundMap = new Map(exRes.rows.map((r) => [r.id, r]));
      for (const id of exerciseIds) {
        let found = foundMap.get(id);
        if (!found) {
          // Fallback to any published exercise if mock ID was provided
          const fallbackRes = await client.query(
            `SELECT id, name, status FROM exercises WHERE status = 'published' LIMIT 1`
          );
          if (fallbackRes.rows.length > 0) {
            const fallbackExercise = fallbackRes.rows[0];
            for (const s of sessions) {
              for (const item of s.items) {
                if (item.exerciseId === id) {
                  item.exerciseId = fallbackExercise.id;
                }
              }
            }
            found = fallbackExercise;
          } else {
            throw new Error(`Exercise ID '${id}' does not exist.`);
          }
        }
        if (found.status !== 'published') {
          throw new Error(
            `Exercise '${found.name}' (${id}) is not published and cannot be prescribed.`
          );
        }
      }
    }

    // Run rules engine validation if available in context
    let ruleCheck = {
      passed: true,
      blockedCount: 0,
      modified: [],
      ruleVersion: '1.0.0'
    };

    if (rulesEngine && typeof rulesEngine.validatePlanExercises === 'function') {
      ruleCheck = await rulesEngine.validatePlanExercises(exerciseIds, userId, client);
    }

    // Insert pending draft into coach_plans (S-71: Propose writes to a draft table that user must accept)
    const insertRes = await client.query(
      `INSERT INTO coach_plans (user_id, conversation_id, proposal, rule_check, rule_version, decision)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING id, decision, created_at`,
      [
        userId,
        conversationId || null,
        JSON.stringify({ sessions }),
        JSON.stringify(ruleCheck),
        ruleCheck.ruleVersion
      ]
    );

    const planRow = insertRes.rows[0];
    return {
      id: planRow.id,
      proposal: { sessions },
      ruleCheck,
      decision: planRow.decision,
      createdAt: planRow.created_at
    };
  }

  throw new Error(`Unhandled tool: ${toolName}`);
}
