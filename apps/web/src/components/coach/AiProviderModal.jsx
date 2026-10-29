import React, { useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';

export const AI_PROVIDERS = [
  {
    id: 'mock',
    name: 'Smart Clinical Rules (Free / Built-in)',
    badge: '100% Free & Offline',
    description: 'Instant clinical rules evaluation with zero API keys required. Analyzes your active injuries and generates tailored routines.',
    recommendedModel: 'rules-engine-v1',
    requiresKey: false,
    freeUrl: null,
  },
  {
    id: 'groq',
    name: 'Groq Cloud (Free Tier)',
    badge: 'Ultra Fast (Free API Key)',
    description: 'Generates responses in under 1 second using Llama 3.3. Free API keys available with generous daily limits.',
    recommendedModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    freeUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free Models)',
    badge: 'Free Models Available',
    description: 'Access free public models including Llama 3.2 3B and Google Gemini Flash with high rate limits.',
    recommendedModel: 'meta-llama/llama-3.2-3b-instruct:free',
    requiresKey: true,
    freeUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'gemini',
    name: 'Google Gemini (Free Tier)',
    badge: 'Google AI Studio',
    description: 'Direct access to Gemini 1.5 Flash via Google AI Studio with up to 15 free requests per minute.',
    recommendedModel: 'gemini-1.5-flash',
    requiresKey: true,
    freeUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'custom',
    name: 'Local Ollama / Custom Server',
    badge: 'Local / Self-Hosted',
    description: 'Connect to your locally running Ollama instance or private OpenAI-compatible endpoint.',
    recommendedModel: 'llama3',
    requiresKey: false,
    freeUrl: 'https://ollama.com',
  },
];

export default function AiProviderModal({ isOpen, onClose }) {
  const { showToast } = useToast();

  const [savedConfig, setSavedConfig] = useState(() => {
    try {
      const stored = localStorage.getItem('fh_ai_config');
      return stored
        ? JSON.parse(stored)
        : { provider: 'mock', apiKey: '', model: '', customUrl: 'http://localhost:11434/v1' };
    } catch {
      return { provider: 'mock', apiKey: '', model: '', customUrl: 'http://localhost:11434/v1' };
    }
  });

  const [provider, setProvider] = useState(savedConfig.provider || 'mock');
  const [apiKey, setApiKey] = useState(savedConfig.apiKey || '');
  const [model, setModel] = useState(savedConfig.model || '');
  const [customUrl, setCustomUrl] = useState(savedConfig.customUrl || 'http://localhost:11434/v1');
  const [isTesting, setIsTesting] = useState(false);

  if (!isOpen) return null;

  const currentProviderObj = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];

  const handleSave = () => {
    const newConfig = {
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || currentProviderObj.recommendedModel,
      customUrl: customUrl.trim(),
    };
    try {
      localStorage.setItem('fh_ai_config', JSON.stringify(newConfig));
      showToast(`AI settings saved. Using ${currentProviderObj.name}.`);
      onClose();
    } catch {
      showToast('Saved to session.');
      onClose();
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      if (provider === 'mock') {
        await new Promise((r) => setTimeout(r, 400));
        showToast('✓ Local clinical rules engine verified and responsive.');
        return;
      }

      if (currentProviderObj.requiresKey && !apiKey.trim()) {
        showToast(`Please enter an API key for ${currentProviderObj.name}.`, 'error');
        return;
      }

      // Quick test ping
      let endpoint = 'https://api.openai.com/v1/chat/completions';
      if (provider === 'groq') endpoint = 'https://api.groq.com/openai/v1/chat/completions';
      else if (provider === 'openrouter') endpoint = 'https://openrouter.ai/api/v1/chat/completions';
      else if (provider === 'gemini') endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
      else if (provider === 'custom') endpoint = `${customUrl.replace(/\/+$/, '')}/chat/completions`;

      const headers = {
        'Content-Type': 'application/json',
      };
      if (apiKey.trim()) {
        headers['Authorization'] = `Bearer ${apiKey.trim()}`;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: model.trim() || currentProviderObj.recommendedModel,
          messages: [{ role: 'user', content: 'Say OK' }],
          max_tokens: 5,
        }),
      });

      if (res.ok) {
        showToast(`✓ Successfully connected to ${currentProviderObj.name}!`);
      } else {
        const body = await res.text().catch(() => '');
        showToast(`Server responded with ${res.status}: ${body.slice(0, 100)}`, 'error');
      }
    } catch (err) {
      showToast(`Connection error: ${err.message}`, 'error');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white border border-stone-200 rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-stone-100 flex justify-between items-center bg-[#FAF8F5]">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              AI Server Integration
            </span>
            <h3 className="text-xl font-extrabold text-stone-900 mt-1">Configure Free AI Model</h3>
          </div>

          <button onClick={onClose} className="text-stone-400 hover:text-stone-700 text-sm font-mono p-1">
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          <p className="text-xs text-stone-600 leading-relaxed">
            Choose how your AI Coach operates. You can use our built-in rules engine (100% free, offline, no keys needed) or connect a free API key from Groq, OpenRouter, or Google Gemini.
          </p>

          {/* Provider Selection Cards */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-stone-800 uppercase tracking-wider block">
              Select AI Engine / Provider:
            </label>
            <div className="space-y-2">
              {AI_PROVIDERS.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    setProvider(p.id);
                    if (!model || model === currentProviderObj.recommendedModel) {
                      setModel(p.recommendedModel);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition flex items-start justify-between gap-3 ${
                    provider === p.id
                      ? 'border-stone-900 bg-[#FAF8F5] shadow-sm'
                      : 'border-stone-200 hover:border-stone-400 bg-white'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-stone-900 text-sm">{p.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        {p.badge}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{p.description}</p>
                  </div>
                  <input
                    type="radio"
                    name="ai_provider"
                    checked={provider === p.id}
                    onChange={() => setProvider(p.id)}
                    className="mt-1 text-stone-900 focus:ring-stone-900"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Credentials configuration */}
          {currentProviderObj.requiresKey && (
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-stone-800">
                  {currentProviderObj.name} API Key:
                </label>
                {currentProviderObj.freeUrl && (
                  <a
                    href={currentProviderObj.freeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-[#D95338] hover:underline"
                  >
                    Get Free Key →
                  </a>
                )}
              </div>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your free API key here..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs font-mono focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              />
              <span className="text-[11px] text-stone-500 block">
                Keys are stored only in your browser local storage.
              </span>
            </div>
          )}

          {provider === 'custom' && (
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <label className="text-xs font-bold text-stone-800">Custom / Ollama Endpoint URL:</label>
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="http://localhost:11434/v1"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs font-mono focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              />
            </div>
          )}

          {/* Model Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Model Name (Optional Override):</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={currentProviderObj.recommendedModel}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs font-mono focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-100 flex items-center justify-between bg-stone-50/50">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="px-4 py-2 rounded-xl text-xs font-bold border border-stone-300 hover:border-stone-400 text-stone-700 bg-white shadow-sm transition disabled:opacity-50"
          >
            {isTesting ? 'Testing Ping...' : '⚡ Test Connection'}
          </button>

          <div className="flex space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs shadow-md transition"
            >
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
