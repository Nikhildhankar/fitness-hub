import React, { useState } from 'react';
import { useRouter, Link } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function SignupPage() {
  const { navigate } = useRouter();
  const { signup } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('2000-01-01');
  const [underAgeError, setUnderAgeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [consents, setConsents] = useState({
    health_data: true,
    ai_coach: true,
    photos: false,
    reminders: false,
  });

  const checkAge = (dateStr) => {
    const birthDate = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age >= 18;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!checkAge(dob)) {
      setUnderAgeError(true);
      return;
    }
    setUnderAgeError(false);
    setLoading(true);

    try {
      await signup(email, password, dob, consents);
      navigate('/today');
    } catch {
      // generic error
    } finally {
      setLoading(false);
    }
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
          Create your free account
        </h2>
        <p className="text-xs text-stone-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#D95338] hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 border border-stone-200 rounded-[28px] shadow-xl space-y-6">
          {underAgeError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold leading-relaxed">
              ⚠ Sign-up blocked: Fitness Hub is strictly for adults 18 and older.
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
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 10 characters (argon2id protected)"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Date of Birth (Age Gate)
                </label>
                <span className="text-[10px] text-stone-400 font-mono">Encrypted</span>
              </div>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
            </div>

            {/* Consents choices (never bundled per PRD A2) */}
            <div className="pt-2 space-y-2 border-t border-stone-100">
              <label className="flex items-start space-x-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consents.health_data}
                  onChange={(e) => setConsents({ ...consents, health_data: e.target.checked })}
                  className="mt-0.5 rounded text-[#D95338]"
                />
                <span>I consent to storage of health & injury records (envelope encrypted).</span>
              </label>

              <label className="flex items-start space-x-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consents.ai_coach}
                  onChange={(e) => setConsents({ ...consents, ai_coach: e.target.checked })}
                  className="mt-0.5 rounded text-[#D95338]"
                />
                <span>I consent to AI Coach workout suggestions.</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-extrabold text-xs sm:text-sm transition shadow-md mt-4"
            >
              {loading ? 'Creating account...' : 'Create Account & Begin →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
