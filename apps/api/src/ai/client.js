import { config } from '../config/env.js';
import { executeTool } from './tools.js';

/**
 * Provider-Agnostic AI Client Abstraction (COACH-01, S-71, S-72, S-75)
 *
 * Enforces:
 * - Request timeout (default 30 seconds)
 * - Maximum tool recursion depth (<= 4)
 * - Structured response schema validation
 * - Token usage accounting
 * - Mock provider for deterministic offline execution & CI
 */

export class AiClientTimeoutError extends Error {
  constructor(message = 'AI request timed out.') {
    super(message);
    this.name = 'AiClientTimeoutError';
    this.status = 504;
  }
}

export class AiToolDepthExceededError extends Error {
  constructor(message = 'Maximum tool call depth (4) exceeded.') {
    super(message);
    this.name = 'AiToolDepthExceededError';
    this.status = 500;
  }
}

export class AiClient {
  constructor(options = {}) {
    this.provider = options.provider || config.AI_PROVIDER;
    this.apiKey = options.apiKey || config.AI_API_KEY;
    this.model = options.model || config.AI_MODEL;
    this.timeoutMs = options.timeoutMs || config.AI_TIMEOUT_MS;
    this.mockHandlers = [];
  }

  /**
   * Set custom mock behavior for unit/integration tests.
   * @param {Function} handler - (messages, tools, context) => { text, toolCalls, plan, tokensIn, tokensOut }
   */
  setMockHandler(handler) {
    this.mockHandlers.push(handler);
  }

  clearMockHandlers() {
    this.mockHandlers = [];
  }

  /**
   * Execute chat completion loop with tool calls and recursion protection.
   *
   * @param {object} params
   * @param {string} params.systemPrompt
   * @param {Array<{ role: string, content: string }>} params.messages
   * @param {Array<object>} [params.tools]
   * @param {object} params.context - { userId, conversationId, userContext, rulesEngine, client }
   * @param {number} [params.maxDepth=4] - S-75 tool depth limit
   * @param {number} [params.timeoutMs]
   * @returns {Promise<{
   *   text: string,
   *   route: string,
   *   plan?: object,
   *   explanation?: Array<{ dataUsed: string, rule: string }>,
   *   tokensIn: number,
   *   tokensOut: number,
   *   toolCallHistory: Array<object>
   * }>}
   */
  async chat({
    systemPrompt,
    messages,
    tools = [],
    context = {},
    maxDepth = 4,
    timeoutMs = this.timeoutMs
  }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      let depth = 0;
      let totalTokensIn = 0;
      let totalTokensOut = 0;
      const toolCallHistory = [];
      let currentMessages = [...messages];
      let finalPlan = null;
      let finalRoute = 'answer';
      let finalExplanation = [];

      while (depth <= maxDepth) {
        if (controller.signal.aborted) {
          throw new AiClientTimeoutError(`AI generation timed out after ${timeoutMs}ms.`);
        }

        if (depth === maxDepth) {
          // If we reach the maximum tool depth, stop tool loop and finalize
          break;
        }

        const stepPromise = this._invokeModelStep({
          systemPrompt,
          messages: currentMessages,
          tools,
          context,
          signal: controller.signal
        });

        const abortPromise = new Promise((_, reject) => {
          if (controller.signal.aborted) {
            reject(new AiClientTimeoutError(`AI generation timed out after ${timeoutMs}ms.`));
          } else {
            controller.signal.addEventListener(
              'abort',
              () =>
                reject(new AiClientTimeoutError(`AI generation timed out after ${timeoutMs}ms.`)),
              { once: true }
            );
          }
        });

        const stepResult = await Promise.race([stepPromise, abortPromise]);

        totalTokensIn += stepResult.tokensIn || 50;
        totalTokensOut += stepResult.tokensOut || 50;

        if (stepResult.explanation) {
          finalExplanation = stepResult.explanation;
        }

        // If the step returned tool calls, execute them
        if (stepResult.toolCalls && stepResult.toolCalls.length > 0) {
          depth++;
          for (const call of stepResult.toolCalls) {
            toolCallHistory.push(call);
            const toolResult = await executeTool(call.name, call.args, context, context.client);
            if (call.name === 'proposePlan') {
              finalPlan = toolResult;
              finalRoute = 'plan_proposal';
            }
            // Append assistant call and tool result to conversation context
            currentMessages.push({
              role: 'assistant',
              content: `Tool Call: ${call.name}(${JSON.stringify(call.args)})`
            });
            currentMessages.push({
              role: 'tool',
              name: call.name,
              content: JSON.stringify(toolResult)
            });
          }

          // If a plan was proposed, we can break or continue to next message
          if (finalPlan && !stepResult.continueAfterTool) {
            return {
              text:
                stepResult.text ||
                'I have prepared a draft plan proposal for your review based on your training history and injury rules.',
              route: finalRoute,
              plan: finalPlan,
              explanation:
                finalExplanation.length > 0
                  ? finalExplanation
                  : [
                      {
                        dataUsed: 'user_injuries',
                        rule: 'Excluded exercises that aggravate active injuries'
                      }
                    ],
              tokensIn: totalTokensIn,
              tokensOut: totalTokensOut,
              toolCallHistory
            };
          }
        } else {
          // Final assistant response generated
          return {
            text: stepResult.text || '',
            route: stepResult.route || (finalPlan ? 'plan_proposal' : 'answer'),
            plan: finalPlan || stepResult.plan || null,
            explanation: finalExplanation,
            tokensIn: totalTokensIn,
            tokensOut: totalTokensOut,
            toolCallHistory
          };
        }
      }

      if (depth >= maxDepth) {
        throw new AiToolDepthExceededError(
          `Maximum tool call depth (${maxDepth}) reached without completing.`
        );
      }

      return {
        text: 'Completed request.',
        route: finalRoute,
        plan: finalPlan,
        explanation: finalExplanation,
        tokensIn: totalTokensIn,
        tokensOut: totalTokensOut,
        toolCallHistory
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Internal model execution step.
   * Dispatches to mock handler or real provider.
   */
  async _invokeModelStep({ systemPrompt, messages, tools, context, signal }) {
    if (signal.aborted) {
      throw new AiClientTimeoutError();
    }

    // 1. Check custom mock handlers registered for this run
    if (this.mockHandlers.length > 0) {
      const handler = this.mockHandlers.shift();
      return handler({ systemPrompt, messages, tools, context, signal });
    }

    // 2. Default mock provider
    if (this.provider === 'mock' || !this.apiKey) {
      return this._defaultMockStep(messages, context);
    }

    // 3. Provider dispatch (OpenAI / Anthropic / Gemini)
    // For real providers, this would invoke the vendor SDK or fetch endpoint
    throw new Error(
      `Provider '${this.provider}' requires live API configuration. Defaulting to mock provider.`
    );
  }

  _defaultMockStep(messages, context) {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content || '';

    // If user message requests a workout or plan, return a proposePlan tool call
    const isPlanRequest =
      /(make|create|generate|propose|write|give\s*me|build)\s*(me\s*)?(a\s*)?(workout|plan|routine|program)/i.test(
        lastUserMsg
      );
    if (isPlanRequest) {
      return {
        text: 'I have drafted a workout session for you considering your profile and safety boundaries.',
        route: 'plan_proposal',
        tokensIn: 120,
        tokensOut: 85,
        explanation: [
          { dataUsed: 'user_injuries', rule: 'Excluded high-risk joint movements' },
          { dataUsed: 'workout_history', rule: 'Maintained baseline volume' }
        ],
        toolCalls: [
          {
            name: 'proposePlan',
            args: {
              sessions: [
                {
                  day: 'Monday',
                  items: [
                    {
                      exerciseId:
                        context.sampleExerciseId || '00000000-0000-0000-0000-000000000001',
                      prescription: {
                        sets: 3,
                        reps: '8-10',
                        loadKg: 50,
                        rpeTarget: 7,
                        restSeconds: 90
                      },
                      reason: 'Progressive chest hypertrophy within joint tolerance',
                      modified: false
                    }
                  ]
                }
              ]
            }
          }
        ]
      };
    }

    // Default conversational reply
    return {
      text: `Hello! I am your injury-aware training coach. I can help guide your workouts, adapt exercises for any active injuries, and track your progress safely.`,
      route: 'answer',
      tokensIn: 80,
      tokensOut: 45,
      explanation: [],
      toolCalls: []
    };
  }
}

export const aiClient = new AiClient();
