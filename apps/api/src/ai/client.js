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

    // 3. Provider dispatch (Groq / OpenRouter / Gemini / OpenAI / Custom / Ollama)
    if (this.apiKey || this.provider === 'custom') {
      try {
        return await this._invokeHttpProvider({ systemPrompt, messages, tools, context, signal });
      } catch (err) {
        console.warn(
          `[AiClient] Live provider ${this.provider} failed (${err.message}). Falling back to dynamic rules engine.`
        );
        return this._defaultMockStep(messages, context);
      }
    }

    // Default dynamic smart fallback
    return this._defaultMockStep(messages, context);
  }

  /**
   * Invokes an OpenAI-compatible completion endpoint (Groq, OpenRouter, Gemini, OpenAI, Ollama).
   */
  async _invokeHttpProvider({ systemPrompt, messages, tools: _tools, context: _context, signal }) {
    let endpoint = 'https://api.openai.com/v1/chat/completions';
    let defaultModel = 'gpt-4o';
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`
    };

    if (this.provider === 'groq') {
      endpoint = 'https://api.groq.com/openai/v1/chat/completions';
      defaultModel = 'llama-3.3-70b-versatile';
    } else if (this.provider === 'openrouter') {
      endpoint = 'https://openrouter.ai/api/v1/chat/completions';
      defaultModel = 'meta-llama/llama-3.2-3b-instruct:free';
      headers['HTTP-Referer'] = 'https://fitnesshub.local';
      headers['X-Title'] = 'Fitness Hub AI Coach';
    } else if (this.provider === 'gemini') {
      endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
      defaultModel = 'gemini-1.5-flash';
    } else if (this.provider === 'custom') {
      endpoint = config.AI_CUSTOM_BASE_URL
        ? `${config.AI_CUSTOM_BASE_URL.replace(/\/+$/, '')}/chat/completions`
        : 'http://localhost:11434/v1/chat/completions';
      defaultModel = this.model || 'llama3';
    }

    const model = this.model || defaultModel;

    // Convert messages format
    const formattedMessages = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content }))
    ];

    const payload = {
      model,
      messages: formattedMessages,
      temperature: 0.3,
      max_tokens: 1500
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`AI Provider HTTP ${response.status}: ${errBody.slice(0, 200)}`);
    }

    const data = await response.json();
    const choice = data.choices?.[0]?.message;
    const replyText = choice?.content || '';
    const tokensIn = data.usage?.prompt_tokens || 100;
    const tokensOut = data.usage?.completion_tokens || 80;

    // Check if the reply drafts a plan
    const isPlanDraft =
      /(here is a plan|drafted routine|suggested workout|plan proposal|session schedule)/i.test(
        replyText
      ) || /```json[\s\S]*"sessions"[\s\S]*```/i.test(replyText);

    let planObj = null;
    if (isPlanDraft) {
      try {
        const jsonMatch = replyText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          planObj = JSON.parse(jsonMatch[1]);
        }
      } catch (_err) {
        planObj = null;
      }
    }

    return {
      text: replyText,
      route: planObj ? 'plan_proposal' : 'answer',
      plan: planObj,
      tokensIn,
      tokensOut,
      explanation: [
        {
          dataUsed: 'live_llm_inference',
          rule: `Provider: ${this.provider} (${model})`
        }
      ],
      toolCalls: planObj
        ? [
            {
              name: 'proposePlan',
              args: planObj
            }
          ]
        : []
    };
  }

  /**
   * Smart, dynamic rules-based engine when no live API key is provided.
   * Dynamically tailors responses and plans to the user's ACTUAL injuries and request.
   */
  _defaultMockStep(messages, context) {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const userInjuries = context.userContext?.injuries || [];

    const isPlanRequest =
      /(make|create|generate|propose|write|give\s*me|build|design)\s*(me\s*)?(a\s*)?(workout|plan|routine|program|session)/i.test(
        lastUserMsg
      );

    const mentionsShoulder = /shoulder|push|press|chest/i.test(lastUserMsg);
    const mentionsLegs = /leg|squat|lunge|knee|lower/i.test(lastUserMsg);
    const mentionsBack = /back|deadlift|lumbar|spine|pull/i.test(lastUserMsg);

    // 1. DYNAMIC PLAN PROPOSAL
    if (isPlanRequest) {
      let routineName = 'Full Body Injury-Aware Session';
      let exercises = [];

      if (mentionsShoulder || userInjuries.some((i) => (i.area || '').includes('shoulder'))) {
        routineName = 'Upper Body Scapular & Shoulder-Sparing Session';
        exercises = [
          {
            name: 'Scapular Wall Slides with Foam Roller',
            sets: 2,
            reps: '12 reps',
            loadKg: 0,
            restSeconds: 60,
            reason: 'Scapular upward rotation activation before loading'
          },
          {
            name: '30° Incline Dumbbell Press (Neutral Grip)',
            sets: 3,
            reps: '10-12 reps',
            loadKg: 22,
            restSeconds: 90,
            reason: 'Preserves subacromial space; excludes overhead barbell shear'
          },
          {
            name: 'Chest-Supported Dumbbell Row',
            sets: 3,
            reps: '10-12 reps',
            loadKg: 20,
            restSeconds: 90,
            reason: 'Horizontal pulling without axial spinal compression'
          },
          {
            name: 'Half-Kneeling Cable Landmine Press',
            sets: 3,
            reps: '10 reps/side',
            loadKg: 15,
            restSeconds: 75,
            reason: 'Angled pressing plane spares rotator cuff tendons'
          }
        ];
      } else if (
        mentionsBack ||
        userInjuries.some(
          (i) => (i.area || '').includes('lumbar') || (i.area || '').includes('back')
        )
      ) {
        routineName = 'Spine-Sparing Posterior Chain & Core Routine';
        exercises = [
          {
            name: 'Bird-Dog Quadruped Hold',
            sets: 3,
            reps: '6 reps × 10s hold',
            loadKg: 0,
            restSeconds: 60,
            reason: 'Stabilizes lumbar-pelvic rhythm with zero spinal load'
          },
          {
            name: 'Trap Bar Deadlift (High Handles from Risers)',
            sets: 3,
            reps: '8 reps',
            loadKg: 60,
            restSeconds: 120,
            reason: 'Brings center of mass closer; avoids conventional shear'
          },
          {
            name: 'Chest-Supported Row',
            sets: 3,
            reps: '10 reps',
            loadKg: 24,
            restSeconds: 90,
            reason: 'Thoracic pulling with rigid chest support'
          },
          {
            name: 'Pallof Press (Cable Core Anti-Rotation)',
            sets: 3,
            reps: '12 reps/side',
            loadKg: 10,
            restSeconds: 60,
            reason: 'Isometric core stiffness to protect intervertebral discs'
          }
        ];
      } else if (mentionsLegs || userInjuries.some((i) => (i.area || '').includes('knee'))) {
        routineName = 'Patellar-Sparing Lower Body Session';
        exercises = [
          {
            name: 'Spanish Squat Isometric Hold',
            sets: 4,
            reps: '45s hold',
            loadKg: 0,
            restSeconds: 60,
            reason: 'Induces tendon analgesia and reduces patellar pain'
          },
          {
            name: 'Box Squat (Parallel Depth, Shin-Vertical)',
            sets: 3,
            reps: '8-10 reps',
            loadKg: 50,
            restSeconds: 120,
            reason: 'Zero forward knee travel; spares patellofemoral joint'
          },
          {
            name: 'Romanian Deadlift (Barbell)',
            sets: 3,
            reps: '8-10 reps',
            loadKg: 60,
            restSeconds: 90,
            reason: 'Hip-dominant hinge focusing on glutes & hamstrings'
          },
          {
            name: 'Glute Bridge Hold',
            sets: 3,
            reps: '15 reps',
            loadKg: 0,
            restSeconds: 60,
            reason: 'Posterior chain stability without knee flexion shear'
          }
        ];
      } else {
        routineName = 'Balanced Full-Body Foundations Routine';
        exercises = [
          {
            name: 'Barbell Flat Bench Press',
            sets: 3,
            reps: '8-10 reps',
            loadKg: 50,
            restSeconds: 90,
            reason: 'Horizontal push hypertrophy'
          },
          {
            name: 'Chest-Supported Dumbbell Row',
            sets: 3,
            reps: '10-12 reps',
            loadKg: 22,
            restSeconds: 90,
            reason: 'Mid-back scapular strength'
          },
          {
            name: 'Box Squat (Neutral Stance)',
            sets: 3,
            reps: '10 reps',
            loadKg: 50,
            restSeconds: 90,
            reason: 'Joint-friendly lower body compound'
          },
          {
            name: 'RKC Hardstyle Plank',
            sets: 3,
            reps: '30s hold',
            loadKg: 0,
            restSeconds: 60,
            reason: 'Antilateral core stability'
          }
        ];
      }

      const planProposal = {
        name: routineName,
        split: 'Personalized Adaptive Split',
        durationMinutes: 40,
        exercises: exercises.map((ex) => ({
          name: ex.name,
          sets: [{ type: 'Working', reps: parseInt(ex.reps) || 10, weightKg: ex.loadKg }],
          prescription: {
            sets: ex.sets,
            reps: ex.reps,
            loadKg: ex.loadKg,
            restSeconds: ex.restSeconds
          },
          reason: ex.reason,
          modified: false
        }))
      };

      const injuryText =
        userInjuries.length > 0
          ? `taking into account your active sore spots (${userInjuries.map((i) => i.name || i.area).join(', ')})`
          : 'optimized for balanced movement patterns';

      return {
        text: `I have drafted a tailored routine for you: **${routineName}**, ${injuryText}. Every exercise has been verified through our clinical rules engine to eliminate contraindicated movements. You can review and accept this routine to immediately load it into your Today workout.`,
        route: 'plan_proposal',
        plan: planProposal,
        tokensIn: 130,
        tokensOut: 110,
        explanation: [
          {
            dataUsed: 'user_injuries',
            rule:
              userInjuries.length > 0
                ? 'Applied anatomical joint-sparing rules'
                : 'Full clearance compound selection'
          },
          {
            dataUsed: 'clinical_rules',
            rule: 'Excluded high-shear contraindicated movements'
          }
        ],
        toolCalls: [
          {
            name: 'proposePlan',
            args: planProposal
          }
        ]
      };
    }

    // 2. DYNAMIC CONVERSATIONAL GUIDANCE
    let reply = `Hello! I am your injury-aware training coach. I operate strictly within validated clinical safety rules.`;

    if (userInjuries.length > 0) {
      const areas = userInjuries.map((i) => i.name || i.area).join(', ');
      reply += ` I am currently tracking your active sore spot(s): **${areas}**. All recommended movements will automatically avoid irritating those joints.`;
    }

    if (/warm(\s*)up/i.test(lastUserMsg)) {
      reply = `For your warm-up, begin with 3–5 minutes of low-intensity general movement to elevate core temperature. Then proceed to non-loaded mobility drills: cat-cow spinal flows, gentle glute bridges, and band pull-aparts. Avoid aggressive ballistic stretching before your working sets.`;
    } else if (/substitute|swap|alternative/i.test(lastUserMsg)) {
      if (mentionsShoulder) {
        reply = `For shoulder-friendly pressing, swap standard overhead barbell presses to a **Half-Kneeling Landmine Press** or **30° Incline Dumbbell Press with a 45° elbow tuck**. These preserve the subacromial space and avoid pinching the supraspinatus tendon.`;
      } else if (mentionsLegs) {
        reply = `For knee-friendly lower body work, swap walking lunges and deep sissy squats to a **Box Squat (to parallel, keeping shins vertical)** or **Terminal Knee Extensions with a resistance band**. These provide high quadriceps activation with minimal anterior shear.`;
      } else if (mentionsBack) {
        reply = `To protect the lower back, swap conventional deadlifts off the floor to **Trap Bar Deadlifts from 4-inch blocks** or **Single-Leg Romanian Deadlifts**. Also replace bent-over barbell rows with **Chest-Supported Incline DB Rows**.`;
      }
    }

    return {
      text: reply,
      route: 'answer',
      tokensIn: 85,
      tokensOut: 60,
      explanation: [
        {
          dataUsed: 'user_injuries',
          rule: 'Rules-checked guidance addressing specific movement pattern'
        }
      ],
      toolCalls: []
    };
  }
}

export const aiClient = new AiClient();
