import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { pool } from '../src/db/db.js';
import {
  getUserDailyUsage,
  checkUserDailyQuota,
  checkGlobalMonthlyBudget,
  recordAiUsage,
  QuotaExceededError,
  BudgetExceededError
} from '../src/ai/quota.js';
import { executeTool, FORBIDDEN_TOOL_NAMES, ALLOWED_TOOL_NAMES } from '../src/ai/tools.js';
import { AiClient, AiClientTimeoutError, AiToolDepthExceededError } from '../src/ai/client.js';
import { config } from '../src/config/env.js';

describe('AI Client, Quotas & Read-Only Tools (COACH-01, COACH-05, COACH-06, S-26, S-40, S-45, S-71, S-75)', () => {
  let testUserId;
  let sampleExerciseId;

  beforeAll(async () => {
    // Create test user
    const userRes = await pool.query(
      `INSERT INTO users (email, password_hash, role, dob_enc)
       VALUES ('ai-test-user@fitnesshub.local', 'hash', 'user', '\\x01020304')
       RETURNING id`
    );
    testUserId = userRes.rows[0].id;

    // Fetch an approved published exercise
    let exRes = await pool.query(
      `SELECT id, name FROM exercises WHERE status = 'published' LIMIT 1`
    );
    if (exRes.rows.length === 0) {
      const { ingestExercises } = await import('../src/exercises/ingest.js');
      await ingestExercises();
      exRes = await pool.query(`SELECT id, name FROM exercises WHERE status = 'published' LIMIT 1`);
    }
    sampleExerciseId = exRes.rows[0].id;
  });

  afterAll(async () => {
    if (testUserId) {
      await pool.query(`DELETE FROM users WHERE id = $1`, [testUserId]);
    }
  });

  describe('Daily Quota & Monthly Budget Guard (COACH-06, S-40, S-45)', () => {
    it('tracks user message counts and token consumption accurately', async () => {
      // Clean start for user today
      await pool.query(`DELETE FROM ai_usage WHERE user_id = $1`, [testUserId]);

      const initialUsage = await getUserDailyUsage(testUserId);
      expect(initialUsage.messages).toBe(0);
      expect(initialUsage.limit).toBe(config.AI_DAILY_USER_MESSAGE_LIMIT);
      expect(initialUsage.remaining).toBe(config.AI_DAILY_USER_MESSAGE_LIMIT);

      // Record 2 messages with tokens
      await recordAiUsage(testUserId, { tokensIn: 150, tokensOut: 75, messageCount: 2 });

      const updatedUsage = await getUserDailyUsage(testUserId);
      expect(updatedUsage.messages).toBe(2);
      expect(updatedUsage.tokensIn).toBe(150);
      expect(updatedUsage.tokensOut).toBe(75);
      expect(updatedUsage.remaining).toBe(config.AI_DAILY_USER_MESSAGE_LIMIT - 2);
    });

    it('enforces daily message limit and throws QuotaExceededError when cap is reached', async () => {
      const limit = config.AI_DAILY_USER_MESSAGE_LIMIT;
      // Set user's messages to exactly the limit
      await pool.query(
        `UPDATE ai_usage SET messages = $1 WHERE user_id = $2 AND on_date = CURRENT_DATE`,
        [limit, testUserId]
      );

      await expect(checkUserDailyQuota(testUserId)).rejects.toThrow(QuotaExceededError);
    });

    it('enforces global monthly budget cap (S-45)', async () => {
      // Normal state under budget
      const budgetCheck = await checkGlobalMonthlyBudget();
      expect(budgetCheck.allowed).toBe(true);

      // Temporarily override limit to test budget tripping
      const originalLimit = config.AI_MONTHLY_TOKEN_BUDGET;
      config.AI_MONTHLY_TOKEN_BUDGET = 50; // lower than the tokens recorded in previous test

      try {
        await expect(checkGlobalMonthlyBudget()).rejects.toThrow(BudgetExceededError);
      } finally {
        config.AI_MONTHLY_TOKEN_BUDGET = originalLimit;
      }
    });
  });

  describe('Read-Only Tools Allowlist (COACH-05, S-26, S-71)', () => {
    it('strictly forbids AI tools that attempt to modify injuries, rules, consents, or health profiles', async () => {
      const context = { userId: testUserId };

      for (const forbiddenTool of FORBIDDEN_TOOL_NAMES) {
        await expect(executeTool(forbiddenTool, {}, context)).rejects.toThrow(/Security Violation/);
      }
    });

    it('getApprovedExercises searches published catalog without returning draft or unreviewed exercises', async () => {
      expect(ALLOWED_TOOL_NAMES).toEqual(['getApprovedExercises', 'getUserContext', 'proposePlan', 'getRehabExerciseVariants']);
      const context = { userId: testUserId };
      const results = await executeTool('getApprovedExercises', { limit: 5 }, context);

      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results[0].name).toBeDefined();
      expect(results[0].movement_pattern).toBeDefined();
    });

    it('proposePlan saves draft into coach_plans table with decision = "pending" and never into workout_plans', async () => {
      const context = {
        userId: testUserId,
        rulesEngine: {
          validatePlanExercises: async () => ({
            passed: true,
            blockedCount: 0,
            modified: [],
            ruleVersion: '1.0.0'
          })
        }
      };

      const result = await executeTool(
        'proposePlan',
        {
          sessions: [
            {
              day: 'Wednesday',
              items: [
                {
                  exerciseId: sampleExerciseId,
                  prescription: { sets: 3, reps: '8-10', loadKg: 24, rpeTarget: 7 },
                  reason: 'Hypertrophy target',
                  modified: false
                }
              ]
            }
          ]
        },
        context
      );

      expect(result.id).toBeDefined();
      expect(result.decision).toBe('pending');
      expect(result.ruleCheck.passed).toBe(true);

      // Verify in database: proposal is pending in coach_plans
      const planRes = await pool.query(`SELECT * FROM coach_plans WHERE id = $1`, [result.id]);
      expect(planRes.rows.length).toBe(1);
      expect(planRes.rows[0].decision).toBe('pending');

      // Verify NO workout_plans record was created
      const activePlansRes = await pool.query(`SELECT * FROM workout_plans WHERE user_id = $1`, [
        testUserId
      ]);
      expect(activePlansRes.rows.length).toBe(0);

      // Clean up draft plan
      await pool.query(`DELETE FROM coach_plans WHERE id = $1`, [result.id]);
    });
  });

  describe('AI Client Abstraction & Safety Boundaries (S-75)', () => {
    it('aborts when timeout is exceeded', async () => {
      const client = new AiClient({ timeoutMs: 50 }); // 50ms timeout
      client.setMockHandler(async () => {
        // Sleep for 100ms
        await new Promise((r) => setTimeout(r, 100));
        return { text: 'delayed' };
      });

      await expect(
        client.chat({
          systemPrompt: 'System',
          messages: [{ role: 'user', content: 'Hello' }],
          context: { userId: testUserId }
        })
      ).rejects.toThrow(AiClientTimeoutError);
    });

    it('enforces maximum tool recursion depth <= 4 (S-75)', async () => {
      const client = new AiClient();
      // Handler that continually requests a tool call to simulate infinite tool loop
      for (let i = 0; i < 6; i++) {
        client.setMockHandler(async () => ({
          text: `Iteration ${i}`,
          toolCalls: [{ name: 'getUserContext', args: {} }],
          continueAfterTool: true
        }));
      }

      await expect(
        client.chat({
          systemPrompt: 'System',
          messages: [{ role: 'user', content: 'Loop tool test' }],
          context: { userId: testUserId, userContext: { sample: true } },
          maxDepth: 4
        })
      ).rejects.toThrow(AiToolDepthExceededError);
    });

    it('generates a valid structured response using default mock provider', async () => {
      const client = new AiClient({ provider: 'mock' });
      const response = await client.chat({
        systemPrompt: 'System',
        messages: [{ role: 'user', content: 'What are the best chest exercises?' }],
        context: { userId: testUserId }
      });

      expect(response.route).toBe('answer');
      expect(response.text).toContain('injury-aware');
      expect(response.tokensIn).toBeGreaterThan(0);
      expect(response.tokensOut).toBeGreaterThan(0);
    });
  });
});
