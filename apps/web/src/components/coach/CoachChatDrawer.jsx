import React, { useState, useRef, useEffect } from 'react';

/**
 * Coach Chat Drawer (COACH-01, COACH-02, COACH-04, COACH-08, S-71, S-72, S-76)
 *
 * Full conversational slide-over / overlay with:
 * - Redacted context transparency trigger button
 * - Daily message quota meter
 * - Pending draft proposal card with verified rules badge and accept/reject actions
 * - Emergency safety event cards with crisis helplines
 * - Transparent explanation chips showing what data was used
 */
export default function CoachChatDrawer({
  isOpen,
  onClose,
  messages = [],
  onSendMessage,
  onAcceptPlan,
  onRejectPlan,
  onOpenContextModal,
  dailyQuota = { messages: 0, limit: 30 },
  isSending = false
}) {
  const [inputText, setInputText] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending) return;
    setInputText('');
    await onSendMessage(trimmed);
  };

  const handleAccept = async (planId) => {
    setAcceptingId(planId);
    try {
      await onAcceptPlan(planId);
    } finally {
      setAcceptingId(null);
    }
  };

  const handleReject = async (planId) => {
    setRejectingId(planId);
    try {
      await onRejectPlan(planId);
    } finally {
      setRejectingId(null);
    }
  };

  const quotaRemaining = Math.max(0, dailyQuota.limit - dailyQuota.messages);
  const isQuotaExhausted = dailyQuota.messages >= dailyQuota.limit;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-xl bg-zinc-950 border-l border-zinc-800 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/70 flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h2 className="text-lg font-bold text-zinc-100">AI Training Coach</h2>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-medium">
                Injury-Aware
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Strict rules guardrails • Draft proposals only • No nutrition
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onOpenContextModal}
              className="text-xs px-2.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors flex items-center space-x-1"
              title="View & customize what data the AI coach can see"
            >
              <span>Context & Privacy</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              aria-label="Close chat drawer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Quota & Safeguards Status Bar */}
        <div className="px-4 py-2 bg-zinc-900/40 border-b border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
          <div className="flex items-center space-x-2">
            <span>Daily Quota:</span>
            <span
              className={`font-semibold ${isQuotaExhausted ? 'text-rose-400' : 'text-zinc-300'}`}
            >
              {dailyQuota.messages} / {dailyQuota.limit} used ({quotaRemaining} left)
            </span>
          </div>
          <span className="text-zinc-500">Photos & DOB excluded</span>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
              <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-3 text-zinc-400">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                  />
                </svg>
              </div>
              <p className="text-sm font-medium text-zinc-300 mb-1">
                Your Injury-Aware Coach is Ready
              </p>
              <p className="text-xs text-zinc-500 max-w-sm">
                Ask how to substitute an exercise around a sore shoulder, modify weekly frequency,
                or generate an adaptable draft training plan.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isAssistant = msg.role === 'assistant';
              const isEmergency = msg.safety?.urgency === 'emergency';
              const hasPlan = Boolean(msg.plan);

              return (
                <div
                  key={msg.id || idx}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-none'
                        : isEmergency
                          ? 'bg-rose-950/80 border border-rose-800 text-rose-100 rounded-bl-none'
                          : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-none'
                    }`}
                  >
                    {/* Emergency Alert Banner */}
                    {isEmergency && (
                      <div className="mb-2 pb-2 border-b border-rose-800/80">
                        <div className="flex items-center space-x-1.5 text-rose-400 font-bold text-xs uppercase tracking-wider">
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                            />
                          </svg>
                          <span>Emergency Medical Red Flag</span>
                        </div>
                        <p className="text-xs text-rose-300 mt-1">
                          Please seek immediate professional medical attention or call emergency
                          services (112).
                        </p>
                      </div>
                    )}

                    {/* Main Message Text */}
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                    {/* Draft Plan Card */}
                    {hasPlan && (
                      <div className="mt-3 p-3.5 bg-zinc-950/80 border border-zinc-700/80 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-100">
                            Draft Workout Plan Proposal
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-medium">
                            ✓ Safety Rules Verified
                          </span>
                        </div>

                        {msg.plan.proposal?.sessions?.map((sess, sIdx) => (
                          <div
                            key={sIdx}
                            className="text-xs space-y-1 bg-zinc-900/60 p-2.5 rounded border border-zinc-800/70"
                          >
                            <div className="font-semibold text-zinc-300">
                              {sess.day || `Session ${sIdx + 1}`}
                            </div>
                            {sess.items?.map((item, iIdx) => (
                              <div
                                key={iIdx}
                                className="text-zinc-400 pl-2 border-l border-zinc-700 text-[11px]"
                              >
                                <span className="text-zinc-200">
                                  {item.prescription?.sets || 3} sets
                                </span>{' '}
                                × {item.prescription?.reps || '8-10'}
                                {item.prescription?.loadKg
                                  ? ` @ ${item.prescription.loadKg}kg`
                                  : ''}
                                {item.reason ? ` (${item.reason})` : ''}
                              </div>
                            ))}
                          </div>
                        ))}

                        {/* Plan Decision Controls */}
                        <div className="pt-2 border-t border-zinc-800 flex items-center justify-end space-x-2">
                          {msg.plan.decision === 'accepted' ? (
                            <span className="text-xs text-emerald-400 font-semibold flex items-center space-x-1">
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                              <span>Saved to Workout Plans</span>
                            </span>
                          ) : msg.plan.decision === 'rejected' ? (
                            <span className="text-xs text-zinc-500 font-medium">Plan Declined</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={
                                  rejectingId === msg.plan.id || acceptingId === msg.plan.id
                                }
                                onClick={() => handleReject(msg.plan.id)}
                                className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors"
                              >
                                {rejectingId === msg.plan.id ? 'Declining...' : 'Decline'}
                              </button>
                              <button
                                type="button"
                                disabled={
                                  acceptingId === msg.plan.id || rejectingId === msg.plan.id
                                }
                                onClick={() => handleAccept(msg.plan.id)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center space-x-1"
                              >
                                {acceptingId === msg.plan.id ? (
                                  <span>Saving...</span>
                                ) : (
                                  <>
                                    <span>Accept & Save</span>
                                    <svg
                                      className="w-3.5 h-3.5"
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                                      />
                                    </svg>
                                  </>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Explanations Chips */}
                    {isAssistant && msg.explanation && msg.explanation.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex flex-wrap gap-1">
                        {msg.explanation.map((exp, eIdx) => (
                          <span
                            key={eIdx}
                            className="text-[10px] bg-zinc-800/80 text-zinc-400 px-2 py-0.5 rounded border border-zinc-700/60"
                            title={exp.rule || ''}
                          >
                            ℹ {exp.dataUsed}: {exp.rule}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-900/60">
          <form onSubmit={handleSubmit} className="flex space-x-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isSending || isQuotaExhausted}
              placeholder={
                isQuotaExhausted
                  ? 'Daily message limit reached. Resets at midnight UTC.'
                  : 'Ask about safe substitutions, deloads, or volume...'
              }
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim() || isQuotaExhausted}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white font-medium text-sm rounded-xl transition-colors flex items-center justify-center min-w-[80px]"
            >
              {isSending ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Send'
              )}
            </button>
          </form>
          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500 px-1">
            <span>AI never diagnoses injuries or prescribes nutrition/diets.</span>
            <span>Escalate red flags immediately.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
