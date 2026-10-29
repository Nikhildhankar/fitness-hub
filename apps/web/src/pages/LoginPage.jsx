import React, { useState } from 'react';
import { useRouter, Link } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { navigate } = useRouter();
  const { login, verifyTotp } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  const handleResendEmail = async () => {
    if (!email) return;
    setResending(true);
    try {
      await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      setResendSuccess(true);
    } catch {
      // ignore
    } finally {
      setResending(false);
    }
  };

  // TOTP Challenge State
  const [totpRequired, setTotpRequired] = useState(false);
  const [totpUserId, setTotpUserId] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const [accountNotFound, setAccountNotFound] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setAccountNotFound(false);
    setUnverifiedEmail(false);

    try {
      const res = await login(email, password);

      if (res?.code === 'TOTP_REQUIRED') {
        setTotpRequired(true);
        setTotpUserId(res.userId);
        return;
      }

      if (res?.code === 'AUTHENTICATED') {
        navigate('/today');
      }
    } catch (err) {
      if (err.code === 'ACCOUNT_NOT_FOUND' || err.status === 404) {
        setAccountNotFound(true);
        setError('No account found with this email address. Please create an account to get started.');
      } else if (err.code === 'INVALID_PASSWORD') {
        setError('Incorrect password. Please verify your password and try again.');
      } else {
        setError(err.message || 'Invalid email or password. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTotpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await verifyTotp({
        userId: totpUserId,
        code: useRecoveryCode ? undefined : totpCode.trim(),
        recoveryCode: useRecoveryCode ? recoveryCode.trim() : undefined,
      });
      navigate('/today');
    } catch (err) {
      setError(err.message || 'Invalid two-factor authentication code.');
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
          {totpRequired ? 'Two-Factor Authentication' : 'Sign in to your dashboard'}
        </h2>
        <p className="text-xs text-stone-500">
          {totpRequired ? (
            'Enter the 6-digit verification code from your authenticator app'
          ) : (
            <>
              Or{' '}
              <Link to="/signup" className="font-semibold text-[#D95338] hover:underline">
                create a new account with age verification
              </Link>
            </>
          )}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 border border-stone-200 rounded-[28px] shadow-xl space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold leading-relaxed space-y-2">
              <p>{error}</p>
              {accountNotFound && (
                <div className="pt-1">
                  <Link
                    to="/signup"
                    className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-[11px] shadow-sm transition"
                  >
                    Create Account Now →
                  </Link>
                </div>
              )}
            </div>
          )}

          {unverifiedEmail && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-3 text-xs">
              <div className="font-bold flex items-center space-x-1.5">
                <span>✉</span>
                <span>Email Verification Required</span>
              </div>
              <p className="text-amber-800 leading-relaxed">
                Your account has been created, but your email address has not been verified yet. Check your inbox for the activation link.
              </p>
              {resendSuccess ? (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium text-center">
                  ✓ Verification email resent! Check your inbox or Mailpit.
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={resending}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-bold transition shadow-sm"
                  >
                    {resending ? 'Sending...' : 'Resend Email'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/verify-email')}
                    className="py-2 px-3 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-amber-900 font-bold transition"
                  >
                    Enter Token →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Regular Login Form */}
          {!totpRequired ? (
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
                className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm mt-2"
              >
                {loading ? 'Verifying credentials...' : 'Sign In →'}
              </button>

              <div className="flex justify-between items-center pt-2 text-[11px] text-stone-500">
                <Link to="/verify-email" className="hover:text-stone-900 underline">
                  Verify email with token
                </Link>
                <span className="font-mono text-stone-400">Argon2id Encrypted</span>
              </div>
            </form>
          ) : (
            /* TOTP Challenge Form */
            <form onSubmit={handleTotpSubmit} className="space-y-4">
              {!useRecoveryCode ? (
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    6-Digit Authenticator Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-4 py-3 rounded-xl border border-stone-300 text-center tracking-[0.5em] text-lg font-mono bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Emergency Backup Recovery Code
                  </label>
                  <input
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="e.g. A1B2-C3D4"
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs font-mono bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Single-use recovery codes are invalidated immediately after consumption.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm transition shadow-sm"
              >
                {loading ? 'Verifying Code...' : 'Complete Two-Factor Sign In →'}
              </button>

              <div className="flex justify-between items-center pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUseRecoveryCode(!useRecoveryCode)}
                  className="text-stone-600 hover:text-stone-900 underline font-medium"
                >
                  {useRecoveryCode ? 'Use 6-digit TOTP code' : 'Lost device? Use recovery code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotpRequired(false);
                    setTotpCode('');
                    setRecoveryCode('');
                  }}
                  className="text-stone-400 hover:text-stone-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
