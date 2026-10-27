import { pool } from '../db/db.js';
import { config } from '../config/env.js';

/**
 * AI Quota and Budget Guard (COACH-06, S-40, S-45, S-75)
 */

export class QuotaExceededError extends Error {
  constructor(message = 'Daily message quota exceeded for AI coach.') {
    super(message);
    this.name = 'QuotaExceededError';
    this.status = 429;
    this.code = 'QUOTA_EXCEEDED';
  }
}

export class BudgetExceededError extends Error {
  constructor(message = 'Coach temporarily unavailable due to monthly budget limit.') {
    super(message);
    this.name = 'BudgetExceededError';
    this.status = 503;
    this.code = 'BUDGET_EXCEEDED';
  }
}

/**
 * Get the daily usage stats for a user for today.
 * @param {string} userId
 * @param {object} [client] - optional pg client / pool
 * @returns {Promise<{ messages: number, limit: number, remaining: number, tokensIn: number, tokensOut: number }>}
 */
export async function getUserDailyUsage(userId, client = pool) {
  const limit = config.AI_DAILY_USER_MESSAGE_LIMIT;
  const res = await client.query(
    `SELECT messages, tokens_in, tokens_out 
     FROM ai_usage 
     WHERE user_id = $1 AND on_date = CURRENT_DATE`,
    [userId]
  );

  const row = res.rows[0];
  const messages = row ? row.messages : 0;
  const tokensIn = row ? row.tokens_in : 0;
  const tokensOut = row ? row.tokens_out : 0;
  const remaining = Math.max(0, limit - messages);

  return {
    messages,
    limit,
    remaining,
    tokensIn,
    tokensOut
  };
}

/**
 * Check if the user is allowed to send a message today based on daily quota.
 * Throws QuotaExceededError if limit reached.
 * @param {string} userId
 * @param {object} [client]
 * @returns {Promise<{ allowed: boolean, count: number, limit: number }>}
 */
export async function checkUserDailyQuota(userId, client = pool) {
  const usage = await getUserDailyUsage(userId, client);
  if (usage.messages >= usage.limit) {
    throw new QuotaExceededError(`Daily quota of ${usage.limit} messages reached for today.`);
  }
  return {
    allowed: true,
    count: usage.messages,
    limit: usage.limit
  };
}

/**
 * Check if the global monthly AI token budget has been exceeded.
 * Throws BudgetExceededError if monthly cap reached (S-45).
 * @param {object} [client]
 * @returns {Promise<{ allowed: boolean, currentTokens: number, maxTokens: number }>}
 */
export async function checkGlobalMonthlyBudget(client = pool) {
  const maxTokens = config.AI_MONTHLY_TOKEN_BUDGET;
  const res = await client.query(
    `SELECT COALESCE(SUM(tokens_in + tokens_out), 0)::bigint AS total_tokens
     FROM ai_usage
     WHERE on_date >= date_trunc('month', CURRENT_DATE)`
  );

  const currentTokens = Number(res.rows[0]?.total_tokens || 0);
  if (currentTokens >= maxTokens) {
    throw new BudgetExceededError();
  }

  return {
    allowed: true,
    currentTokens,
    maxTokens
  };
}

/**
 * Record message and token consumption for a user on CURRENT_DATE.
 * @param {string} userId
 * @param {{ tokensIn?: number, tokensOut?: number, messageCount?: number }} metrics
 * @param {object} [client]
 */
export async function recordAiUsage(
  userId,
  { tokensIn = 0, tokensOut = 0, messageCount = 1 } = {},
  client = pool
) {
  await client.query(
    `INSERT INTO ai_usage (user_id, on_date, messages, tokens_in, tokens_out)
     VALUES ($1, CURRENT_DATE, $2, $3, $4)
     ON CONFLICT (user_id, on_date) DO UPDATE
     SET messages = ai_usage.messages + EXCLUDED.messages,
         tokens_in = ai_usage.tokens_in + EXCLUDED.tokens_in,
         tokens_out = ai_usage.tokens_out + EXCLUDED.tokens_out`,
    [userId, messageCount, tokensIn, tokensOut]
  );
}
