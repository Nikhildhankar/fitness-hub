import React, { useState, useEffect } from 'react';
import { useRouter, Link } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function VerifyEmailPage() {
  const { navigate } = useRouter();
  const { verifyEmail } = useAuth();

  const [token, setToken] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'verifying' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');

  // Auto-detect token from URL query string if present
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlToken = searchParams.get('token');
      if (urlToken) {
        setToken(urlToken);
        handleVerify(urlToken);
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, []);

  const handleVerify = async (tokenToVerify) => {
    const t = tokenToVerify || token;
    if (!t.trim()) {
      setStatus('error');
      setErrorMessage('Please enter your email verification token.');
      return;
    }

    setStatus('verifying');
    setErrorMessage('');

    try {
      const res = await verifyEmail(t.trim());
      if (res && res.code === 'VERIFIED') {
        setStatus('success');
      } else {
        setStatus('error');
        setErrorMessage(
          res?.message || 'Verification failed. The token may be expired or invalid.'
        );
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message || 'Unable to verify email. Please check the token.');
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
          Verify Your Email
        </h2>
        <p className="text-xs text-stone-500">
          Confirm your email address or proceed directly to your training dashboard.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 border border-stone-200 rounded-[28px] shadow-xl space-y-6">
          {status === 'verifying' && (
            <div className="text-center py-8 space-y-3">
              <div className="w-10 h-10 border-4 border-stone-200 border-t-[#D95338] rounded-full animate-spin mx-auto" />
              <div className="text-xs font-mono font-bold text-stone-600">
                Verifying token with secure database...
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xl mx-auto font-bold">
                ✓
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-stone-900">
                  Email Confirmed Successfully
                </h3>
                <p className="text-xs text-stone-500">
                  Your email address is verified. You can start training immediately.
                </p>
              </div>
              <button
                onClick={() => navigate('/today')}
                className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-xs sm:text-sm transition shadow-md"
              >
                Go to Today's Dashboard →
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold leading-relaxed">
                ⚠ {errorMessage}
              </div>
              <div className="space-y-3">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Enter Verification Token
                </label>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste token from verification email"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900 font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleVerify(token)}
                  className="w-full py-3 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs transition shadow-sm"
                >
                  Verify Token Now
                </button>
              </div>
              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
                >
                  Back to Sign In
                </Link>
              </div>
            </div>
          )}

          {status === 'idle' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerify(token);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Verification Token
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste token from your inbox"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900 font-mono"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Check your email for the verification link or token sent after sign-up.
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
              >
                Confirm Email Verification →
              </button>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
                >
                  Already verified? Sign in here
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
