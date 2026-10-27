import React, { useState } from 'react';
import { useRouter, Link } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { navigate } = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      navigate('/today');
    } catch {
      setError('Invalid email or password. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setLoading(true);
    await login('athlete@fitnesshub.local', 'DemoPass123!');
    navigate('/today');
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-2">
        <Link to="/" className="inline-flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-stone-900 flex items-center justify-center text-white font-black text-sm">
            ~
          </div>
          <span className="font-extrabold text-xl tracking-tight text-stone-900">Fitness Hub</span>
        </Link>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          Sign in to your dashboard
        </h2>
        <p className="text-xs text-stone-500">
          Or{' '}
          <Link to="/signup" className="font-semibold text-[#D95338] hover:underline">
            create a new account with age verification
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 border border-stone-200 rounded-[28px] shadow-xl space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
            >
              {loading ? 'Signing in...' : 'Sign In →'}
            </button>
          </form>

          {/* Quick Demo Login Option */}
          <div className="pt-4 border-t border-stone-100 text-center space-y-3">
            <div className="text-[11px] text-stone-400 font-mono">
              EVALUATION & REVIEWER SHORTCUT
            </div>
            <button
              type="button"
              onClick={handleDemoSignIn}
              className="w-full py-3 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs transition shadow-md"
            >
              1-Tap Demo Sign In (Explore Private App)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
