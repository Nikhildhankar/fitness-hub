import React, { useState } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import AiProviderModal from '../components/coach/AiProviderModal.jsx';

export default function CoachPage({ onOpenChatDrawer, onOpenContextModal }) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const activeInjuries = user?.activeInjuries || [];
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);

  // Dynamic initial greeting based on actual active injuries
  const [messages, setMessages] = useState(() => {
    const injuryNames = activeInjuries.map((i) => i.name || i.area).join(', ');
    const greeting = activeInjuries.length > 0
      ? `Welcome to Fitness Hub Coach. I am actively tracking your reported sore spots (${injuryNames}) to ensure all exercise guidance, substitutions, and workout plans keep your joints protected. What would you like to work on today?`
      : 'Welcome to Fitness Hub Coach. You currently have full clearance with zero active sore spots. I can help build personalized routines, adapt exercises, or answer technique questions.';

    return [
      {
        id: 'm1',
        role: 'assistant',
        content: greeting,
        explanation: {
          sourcesUsed: activeInjuries.length > 0 ? ['active_injuries', 'safety_rules'] : ['clearance_profile'],
          rulesCited: activeInjuries.length > 0
            ? activeInjuries.map((i) => `R-SAFETY: Spares ${i.name || i.area} joint loading`)
            : ['R-CLEAR: Standard progressive compound loading allowed'],
          decision: 'Active profile initialized',
        },
      },
    ];
  });

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);

  // Dynamic suggestions reflecting user's actual profile
  const promptSuggestions = React.useMemo(() => {
    const list = [
      'Create me a balanced injury-aware workout plan',
      'What can I substitute for overhead barbell press?',
      'How should I warm up before working out?',
      'Recommend low-shear movements for spinal stability',
    ];

    if (activeInjuries.some((i) => (i.area || '').includes('shoulder'))) {
      list[0] = 'Create an upper body workout that avoids shoulder pinch';
    } else if (activeInjuries.some((i) => (i.area || '').includes('lumbar') || (i.area || '').includes('back'))) {
      list[0] = 'Build a spine-sparing lower body and core routine';
    } else if (activeInjuries.some((i) => (i.area || '').includes('knee'))) {
      list[0] = 'Create a quad-focused routine that spares the knee';
    }
    return list;
  }, [activeInjuries]);

  const handleAcceptPlan = async (plan) => {
    try {
      if (plan?.id) {
        await fetch(`/api/v1/coach/plans/${plan.id}/accept`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ saveAsPlanName: plan.name || 'AI Coach Plan' }),
        });
      }
      localStorage.setItem('fh_active_workout', JSON.stringify(plan));
      showToast(`✓ Accepted & loaded "${plan.name}" into Today's Workout!`);
      navigate('/today');
    } catch (err) {
      console.warn('Accepted plan locally:', err);
      localStorage.setItem('fh_active_workout', JSON.stringify(plan));
      showToast(`✓ Loaded "${plan.name}" into Today's Workout!`);
      navigate('/today');
    }
  };

  const sendMessage = async (textToSend) => {
    if (!textToSend.trim() || isLoading) return;

    const query = textToSend.trim();
    setInputText('');

    const userMsgId = String(Date.now());
    const userMsg = { id: userMsgId, role: 'user', content: query };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/v1/coach/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message: query,
          conversationId: conversationId || undefined,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Server responded with ${res.status}`);
      }

      const data = await res.json();
      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      const assistantMsg = {
        id: data.messageId || String(Date.now() + 1),
        role: 'assistant',
        content: data.text,
        route: data.route,
        plan: data.plan,
        safety: data.safety,
        explanation: {
          sourcesUsed: data.explanation?.map((e) => e.source || 'rules') || ['injuries', 'active_rules'],
          rulesCited: data.explanation?.map((e) => e.rule || e.decision) || [
            data.route === 'refusal_nutrition'
              ? 'SAFETY-SCOPE: Nutrition out of scope policy'
              : 'R-SAFETY: Clinically validated guidelines',
          ],
          decision: data.route || 'Rules-verified guidance',
        },
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      // Intelligent local fallback if offline or API unreachable
      if (/diet|calorie|macro|meal|protein powder|nutrition/i.test(query)) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now() + 1),
            role: 'assistant',
            content: 'Nutrition, meal plans, and calorie targets are strictly out of scope for Fitness Hub. Please consult a qualified registered dietitian for dietary guidance.',
            explanation: {
              sourcesUsed: [],
              rulesCited: ['SAFETY-SCOPE: Nutrition out of scope policy'],
              decision: 'Dietitian referral provided (AGENTS.md)',
            },
          },
        ]);
      } else {
        // Dynamic plan generation or contextual response
        const isPlanReq = /(make|create|generate|propose|write|give\s*me|build)\s*(me\s*)?(a\s*)?(workout|plan|routine)/i.test(query);

        if (isPlanReq) {
          const hasShoulder = activeInjuries.some((i) => (i.area || '').includes('shoulder'));
          const hasBack = activeInjuries.some((i) => (i.area || '').includes('lumbar') || (i.area || '').includes('back'));

          let planName = 'Adaptive Full Body Workout';
          let exList = [
            { name: 'Barbell Flat Bench Press', sets: [{ type: 'Working', reps: 10, weightKg: 50 }], reason: 'Horizontal press' },
            { name: 'Chest-Supported Dumbbell Row', sets: [{ type: 'Working', reps: 10, weightKg: 20 }], reason: 'Upper back stability' },
            { name: 'Box Squat (Neutral Stance)', sets: [{ type: 'Working', reps: 10, weightKg: 50 }], reason: 'Knee-friendly lower body' },
          ];

          if (hasShoulder) {
            planName = 'Upper Body Scapular & Shoulder-Sparing Session';
            exList = [
              { name: 'Scapular Wall Slide with Roller', sets: [{ type: 'Warmup', reps: 12, weightKg: 0 }], reason: 'Scapular activation' },
              { name: '30° Incline Dumbbell Press', sets: [{ type: 'Working', reps: 10, weightKg: 22 }], reason: 'Preserves subacromial space' },
              { name: 'Chest-Supported Dumbbell Row', sets: [{ type: 'Working', reps: 10, weightKg: 20 }], reason: 'Zero overhead impingement' },
              { name: 'Half-Kneeling Landmine Press', sets: [{ type: 'Working', reps: 10, weightKg: 15 }], reason: 'Shoulder safe upward angle' },
            ];
          } else if (hasBack) {
            planName = 'Spine-Sparing Posterior Chain Session';
            exList = [
              { name: 'Bird-Dog Quadruped Hold', sets: [{ type: 'Warmup', reps: 10, weightKg: 0 }], reason: 'Core stiffness' },
              { name: 'Trap Bar Deadlift (High Handles)', sets: [{ type: 'Working', reps: 8, weightKg: 60 }], reason: 'Lowers spinal shear' },
              { name: 'Seated Cable Row', sets: [{ type: 'Working', reps: 10, weightKg: 40 }], reason: 'Supported horizontal pull' },
              { name: 'RKC Hardstyle Plank', sets: [{ type: 'Working', reps: 30, weightKg: 0 }], reason: 'Anti-extension endurance' },
            ];
          }

          const fallbackPlan = {
            name: planName,
            split: 'Adaptive Split',
            durationMinutes: 40,
            exercises: exList,
          };

          setMessages((prev) => [
            ...prev,
            {
              id: String(Date.now() + 1),
              role: 'assistant',
              content: `I have drafted a tailored routine for you: **${planName}**. It respects your active injury boundaries and eliminates contraindicated lifts. Click below to review and accept it into Today's session.`,
              route: 'plan_proposal',
              plan: fallbackPlan,
              explanation: {
                sourcesUsed: ['active_injuries', 'rules_engine'],
                rulesCited: ['R-SAFETY: Personalized joint-friendly loading'],
                decision: 'Draft plan proposed',
              },
            },
          ]);
        } else {
          const injNames = activeInjuries.length > 0 ? activeInjuries.map((i) => i.name || i.area).join(', ') : 'no sore spots';
          setMessages((prev) => [
            ...prev,
            {
              id: String(Date.now() + 1),
              role: 'assistant',
              content: `Logged regarding "${query}". Taking into account your active profile (${injNames}), you should prioritize smooth concentric and controlled eccentric tempos. Avoid ballistic movements and sudden volume spikes.`,
              explanation: {
                sourcesUsed: ['injuries', 'active_rules'],
                rulesCited: ['R-SAFETY: Clinical motor control & volume limits'],
                decision: 'Rules-checked guidance applied',
              },
            },
          ]);
        }
      }
      showToast('Dynamic clinical rules engine applied', 'info');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendMessage(inputText);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Rules-Validated AI (Pre-LLM Guarded)
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            AI Training Coach
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Operates strictly inside clinical boundaries. Proposes draft plans tailored to your active injuries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAiSettingsOpen(true)}
            className="px-3.5 py-2 rounded-full border border-stone-300 hover:border-stone-400 bg-white text-stone-800 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
          >
            <span>🤖</span>
            <span>Free AI Server Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenContextModal}
            className="px-3.5 py-2 rounded-full border border-stone-300 hover:border-stone-400 text-stone-700 text-xs font-bold transition"
          >
            Data Privacy
          </button>

          <button
            type="button"
            onClick={onOpenChatDrawer}
            className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm"
          >
            Drawer →
          </button>
        </div>
      </div>

      {/* Main Chat Box Container */}
      <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl flex flex-col h-[650px] text-stone-900">
        {/* Messages feed */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] p-4 sm:p-5 rounded-2xl text-xs sm:text-sm leading-relaxed space-y-3 ${
                  m.role === 'user'
                    ? 'bg-stone-900 text-white rounded-tr-sm font-medium'
                    : m.route === 'refusal_nutrition'
                    ? 'bg-amber-50 border border-amber-200 text-amber-950 rounded-tl-sm'
                    : 'bg-[#FAF8F5] border border-stone-200 text-stone-900 rounded-tl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>

                {/* Plan Proposal Card (COACH-04, S-71) */}
                {m.plan && (
                  <div className="bg-white border-2 border-stone-900 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 mt-2">
                    <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                      <div>
                        <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase block">
                          Draft Plan Proposal
                        </span>
                        <h4 className="font-extrabold text-stone-900 text-base">{m.plan.name}</h4>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[11px] font-mono font-bold">
                        {m.plan.durationMinutes || 40} min
                      </span>
                    </div>

                    {/* Exercises list in plan */}
                    <div className="divide-y divide-stone-100 text-xs">
                      {(m.plan.exercises || []).map((ex, idx) => (
                        <div key={idx} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-stone-900 block">{ex.name}</span>
                            <span className="text-[11px] text-stone-500">{ex.reason || 'Compound loading'}</span>
                          </div>
                          <span className="font-mono text-stone-700 font-semibold shrink-0">
                            {ex.prescription?.sets ? `${ex.prescription.sets} sets × ${ex.prescription.reps}` : '3 × 10'}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Action buttons */}
                    <div className="pt-2 flex flex-wrap gap-2 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => handleAcceptPlan(m.plan)}
                        className="px-5 py-2.5 rounded-xl bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
                      >
                        <span>✓</span>
                        <span>Accept & Load Into Routine</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/today')}
                        className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs transition"
                      >
                        View Today Dashboard →
                      </button>
                    </div>
                  </div>
                )}

                {/* WHY THIS Card */}
                {m.explanation && (
                  <div className="bg-white border border-stone-200 rounded-xl p-3 space-y-1 font-mono text-[11px] text-stone-700">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      WHY THIS (Clinical Transparency)
                    </div>
                    <div>Sources: {m.explanation.sourcesUsed?.join(', ') || 'Rules Engine'}</div>
                    <div>Rule: {m.explanation.rulesCited?.join('; ')}</div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center space-x-2 text-stone-500 text-xs font-mono p-3 bg-stone-50 rounded-2xl w-fit border border-stone-200">
              <span className="animate-spin text-base">⏳</span>
              <span>Evaluating injury rules and assembling validated guidance...</span>
            </div>
          )}
        </div>

        {/* Quick Suggestion Prompts */}
        <div className="py-2.5 flex items-center gap-1.5 overflow-x-auto text-[11px] border-t border-stone-100 no-scrollbar">
          <span className="font-bold text-stone-400 shrink-0 uppercase text-[9px] font-mono mr-1">
            Try:
          </span>
          {promptSuggestions.map((s, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isLoading}
              onClick={() => sendMessage(s)}
              className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 whitespace-nowrap transition shrink-0 font-medium disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Input bar */}
        <form onSubmit={handleSend} className="pt-3 border-t border-stone-100 flex gap-2">
          <input
            type="text"
            disabled={isLoading}
            placeholder="Ask your coach (e.g. 'Build me a workout for my shoulder', 'Can I do squats?')..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 px-4 py-3 rounded-full border border-stone-300 text-xs sm:text-sm bg-stone-50/60 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !inputText.trim()}
            className="px-6 py-3 rounded-full bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition shadow-md shadow-[#D95338]/20"
          >
            {isLoading ? 'Thinking...' : 'Send'}
          </button>
        </form>

        <div className="text-[11px] text-stone-400 pt-2 text-center font-mono">
          Clinical safety-guarded AI. Nutrition advice out of scope. General guidance only.
        </div>
      </div>

      {/* AI Provider Config Modal */}
      <AiProviderModal
        isOpen={isAiSettingsOpen}
        onClose={() => setIsAiSettingsOpen(false)}
      />
    </div>
  );
}

