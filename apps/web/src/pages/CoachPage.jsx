import React, { useState } from 'react';

export default function CoachPage({ onOpenChatDrawer, onOpenContextModal }) {
  const [messages, setMessages] = useState([
    {
      id: 'm1',
      role: 'assistant',
      content: 'Welcome to Fitness Hub Coach! I operate strictly within validated rules and human-reviewed protocols. How can I assist your injury-aware training today?',
      explanation: {
        sourcesUsed: ['injuries', 'active_rehab'],
        rulesCited: ['R-KNEE-01: Loaded knee flexion -> modify'],
        decision: 'Protected knee loading active',
      },
    },
  ]);
  const [inputText, setInputText] = useState('');

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userText = inputText.trim();
    setInputText('');

    const newMsgs = [...messages, { id: String(Date.now()), role: 'user', content: userText }];
    setMessages(newMsgs);

    setTimeout(() => {
      // Nutrition check
      if (/diet|calorie|macro|meal|protein powder|weight loss food/i.test(userText)) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now() + 1),
            role: 'assistant',
            content: 'Nutrition, meal plans, and calorie targets are strictly out of scope for Fitness Hub. Please consult a qualified registered dietitian for dietary guidance.',
            explanation: {
              sourcesUsed: [],
              rulesCited: ['SAFETY-SCOPE: Nutrition out of scope policy'],
              decision: 'Dietitian referral provided',
            },
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now() + 1),
            role: 'assistant',
            content: `Logged regarding "${userText}". I checked your active Right Knee protocol (Phase 2: Rebuild). Today’s lunges have been modified to low box step-downs. Glute bridges remain safe to build hip stability without knee shear.`,
            explanation: {
              sourcesUsed: ['injuries', 'sessions', 'active_rehab'],
              rulesCited: ['R-KNEE-01: Loaded knee flexion -> modify'],
              decision: 'Reviewed protocol substitution applied',
            },
          },
        ]);
      }
    }, 600);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Rules-Validated AI
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            AI Coach
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Operates only inside validated rules. Never diagnoses and never invents clinical rehab.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onOpenContextModal}
            className="px-4 py-2 rounded-full border border-stone-300 hover:border-stone-400 text-stone-700 text-xs font-bold transition"
          >
            Coach Context & Transparency
          </button>
          <button
            onClick={onOpenChatDrawer}
            className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm"
          >
            Slide-over Drawer →
          </button>
        </div>
      </div>

      {/* Main Chat Box Container */}
      <div className="bg-white border border-stone-200 rounded-[28px] p-6 shadow-sm flex flex-col h-[520px]">
        {/* Messages feed */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-stone-900 text-white rounded-tr-sm'
                    : 'bg-stone-50 border border-stone-200 text-stone-900 rounded-tl-sm'
                }`}
              >
                {m.content}

                {/* Explainability Chip (PRD C4) */}
                {m.explanation && (
                  <div className="mt-3 pt-2.5 border-t border-stone-200/80 font-mono text-[11px] text-stone-500 space-y-1">
                    <div className="font-bold uppercase tracking-wider text-[10px] text-stone-400">
                      Why this recommendation
                    </div>
                    <div>Sources: {m.explanation.sourcesUsed.join(', ') || 'None (General inquiry)'}</div>
                    <div>Rule: {m.explanation.rulesCited.join('; ')}</div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Input bar */}
        <form onSubmit={handleSend} className="pt-4 border-t border-stone-100 flex gap-2">
          <input
            type="text"
            placeholder="Ask your coach (e.g., 'My knee felt tight today', 'Suggest overload')..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
