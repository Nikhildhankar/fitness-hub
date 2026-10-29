import React, { useState, useEffect } from 'react';
import { useRouter, Link } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ensureCsrfToken } from '../api/csrf.js';

export default function SignupPage() {
  const { navigate } = useRouter();
  const { signup } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('2000-01-01');
  const [displayName, setDisplayName] = useState('');
  const [underAgeError, setUnderAgeError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [registeredSuccess, setRegisteredSuccess] = useState(false);

  useEffect(() => {
    ensureCsrfToken();
  }, []);

  const [consents, setConsents] = useState({
    health_data: true,
    photos: false,
    reminders: true,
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
    setServerError(null);

    if (!checkAge(dob)) {
      setUnderAgeError(true);
      return;
    }
    setUnderAgeError(false);
    setLoading(true);

    try {
      const res = await signup(email, password, dob, displayName, consents);
      if (res?.code === 'REGISTERED') {
        navigate('/today');
      }
    } catch (err) {
      if (err.code === 'ACCOUNT_EXISTS' || err.status === 409) {
        setServerError('An account with this email already exists. Please log in.');
      } else {
        setServerError(err.message || 'Unable to register account. Please check requirements.');
      }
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
          Create your account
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
          {registeredSuccess ? (
            <div className="space-y-6 text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl mx-auto font-black shadow-sm">
                ✉
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-extrabold text-stone-900">
                  Verification Email Sent
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed max-w-sm mx-auto">
                  We have dispatched a verification link and security token to{' '}
                  <span className="font-mono font-bold text-stone-900">{email}</span>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600 text-left space-y-1 font-mono">
                <div className="text-[10px] text-stone-400 uppercase font-bold">Next Steps</div>
                <div>1. Check your email inbox.</div>
                <div>2. Click the verification link or copy the token.</div>
                <div>3. Complete activation to access your workout ledger.</div>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/verify-email')}
                  className="w-full py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-extrabold text-xs sm:text-sm transition shadow-md"
                >
                  Enter Verification Token →
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="w-full py-2.5 rounded-full border border-stone-300 text-stone-700 font-bold text-xs hover:bg-stone-50 transition"
                >
                  Return to Sign In
                </button>
              </div>
            </div>
          ) : (
            <>
              {underAgeError && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold leading-relaxed">
                  ⚠ Sign-up blocked: Fitness Hub is strictly for adults 18 and older.
                </div>
              )}

              {serverError && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold leading-relaxed">
                  ⚠ {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Display Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Athlete Name"
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>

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
                    Password (Argon2id Protected)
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
                  <p className="text-[10px] text-stone-400 mt-1">
                    Must be at least 10 characters long.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Date of Birth (18+ Age Gate)
                    </label>
                    <span className="text-[10px] text-stone-400 font-mono">Envelope Encrypted</span>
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
                <div className="pt-2 space-y-2.5 border-t border-stone-100">
                  <label className="flex items-start space-x-2 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={consents.health_data}
                      onChange={(e) => setConsents({ ...consents, health_data: e.target.checked })}
                      className="mt-0.5 rounded text-[#D95338]"
                    />
                    <span>I consent to storage of health & injury records (AES-256 envelope encrypted).</span>
                  </label>

                  <label className="flex items-start space-x-2 text-xs text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consents.reminders}
                      onChange={(e) => setConsents({ ...consents, reminders: e.target.checked })}
                      className="mt-0.5 rounded text-[#D95338]"
                    />
                    <span>I consent to training and weekly check-in reminders.</span>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
