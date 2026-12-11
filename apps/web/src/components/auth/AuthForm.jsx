import React, { useState, useEffect } from 'react';
import { useRouter } from '../../router/Router.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { ensureCsrfToken } from '../../api/csrf.js';
import {
  validateLoginForm,
  validateSignupForm,
  calculateAge,
  MIN_PASSWORD_LENGTH
} from './authSchema.js';

export default function AuthForm({ mode = 'login' }) {
  const { navigate } = useRouter();
  const { login, signup, verifyTotp } = useAuth();

  const isSignup = mode === 'signup';

  // Common Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  // Signup-specific Fields
  const [displayName, setDisplayName] = useState('');
  const [dob, setDob] = useState('2000-01-01');
  const [consents, setConsents] = useState({
    health_data: true,
    photos: false,
    reminders: true
  });

  // TOTP 2FA Challenge (Login)
  const [totpRequired, setTotpRequired] = useState(false);
  const [totpUserId, setTotpUserId] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  useEffect(() => {
    ensureCsrfToken();
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    const { valid, errors } = validateLoginForm({ email, password });
    if (!valid) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setLoading(true);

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
      setServerError(err.message || 'Invalid email or password. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    const { valid, errors } = validateSignupForm({ email, password, dob, consents });
    if (!valid) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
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

  const handleTotpSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setLoading(true);

    try {
      await verifyTotp({
        userId: totpUserId,
        code: useRecoveryCode ? undefined : totpCode.trim(),
        recoveryCode: useRecoveryCode ? recoveryCode.trim() : undefined
      });
      navigate('/today');
    } catch (err) {
      setServerError(err.message || 'Invalid authentication code. Please check and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Render TOTP Screen
  if (totpRequired) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center">
            <div className="w-12 h-12 rounded-2xl bg-stone-900 flex items-center justify-center text-white font-black text-xl shadow-md">
              ~
            </div>
          </div>
          <h2 className="mt-4 text-center text-2xl font-extrabold text-stone-900">
            Two-Factor Authentication
          </h2>
          <p className="mt-1 text-center text-xs text-stone-500">
            {useRecoveryCode
              ? 'Enter one of your emergency recovery codes'
              : 'Enter the 6-digit security code from your authenticator app'}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-6 shadow-xl border-2 border-stone-900 rounded-[28px] sm:px-10">
            {serverError && (
              <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {serverError}
              </div>
            )}

            <form onSubmit={handleTotpSubmit} className="space-y-5">
              {!useRecoveryCode ? (
                <div>
                  <label
                    htmlFor="totp-code"
                    className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
                  >
                    6-Digit Security Code
                  </label>
                  <input
                    id="totp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    autoFocus
                    required
                    className="mt-1 block w-full px-4 py-3 bg-[#FBF9F5] border-2 border-stone-300 rounded-xl text-center text-2xl font-mono tracking-widest text-stone-900 focus:outline-none focus:border-stone-900"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="recovery-code"
                    className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
                  >
                    Emergency Recovery Code
                  </label>
                  <input
                    id="recovery-code"
                    type="text"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    placeholder="XXXX-XXXX"
                    autoFocus
                    required
                    className="mt-1 block w-full px-4 py-3 bg-[#FBF9F5] border-2 border-stone-300 rounded-xl text-center text-lg font-mono tracking-wider text-stone-900 focus:outline-none focus:border-stone-900"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={
                  loading ||
                  (!useRecoveryCode && totpCode.length < 6) ||
                  (useRecoveryCode && !recoveryCode.trim())
                }
                className="w-full py-3.5 px-4 rounded-xl text-sm font-extrabold text-white bg-stone-900 hover:bg-stone-800 disabled:opacity-50 transition shadow-md"
              >
                {loading ? 'Verifying...' : 'Verify & Sign In'}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setUseRecoveryCode(!useRecoveryCode);
                    setServerError(null);
                  }}
                  className="text-xs font-bold text-[#D95338] hover:underline"
                >
                  {useRecoveryCode
                    ? '← Use Authenticator App Code'
                    : 'Lost access to app? Use Recovery Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center space-x-2 text-stone-400 hover:text-stone-900 transition text-xs font-bold mb-4"
        >
          <span>← Back to Fitness Hub</span>
        </button>
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-2xl bg-stone-900 flex items-center justify-center text-white font-black text-xl shadow-md">
            ~
          </div>
        </div>
        <h2 className="mt-4 text-3xl font-extrabold text-stone-900 tracking-tight">
          {isSignup ? 'Create Your Account' : 'Welcome Back'}
        </h2>
        <p className="mt-1.5 text-xs text-stone-500">
          {isSignup
            ? 'Injury-aware training, validated physical therapy rehab, zero diet advice.'
            : 'Access your injury-aware routines and weekly check-ins.'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl border-2 border-stone-900 rounded-[28px] sm:px-10">
          {serverError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {serverError}
            </div>
          )}

          <form onSubmit={isSignup ? handleSignupSubmit : handleLoginSubmit} className="space-y-5">
            {/* Display Name (Signup Only) */}
            {isSignup && (
              <div>
                <label
                  htmlFor="display-name"
                  className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
                >
                  Preferred Name / Handle
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Alex"
                  className="mt-1 block w-full px-4 py-2.5 bg-[#FBF9F5] border-2 border-stone-200 rounded-xl text-sm font-semibold text-stone-900 focus:outline-none focus:border-stone-900"
                />
              </div>
            )}

            {/* Email Address */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="athlete@example.com"
                className={`mt-1 block w-full px-4 py-2.5 bg-[#FBF9F5] border-2 rounded-xl text-sm font-semibold text-stone-900 focus:outline-none ${
                  fieldErrors.email
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-stone-200 focus:border-stone-900'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
              >
                Password {isSignup && `(min ${MIN_PASSWORD_LENGTH} chars)`}
              </label>
              <input
                id="password"
                type="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className={`mt-1 block w-full px-4 py-2.5 bg-[#FBF9F5] border-2 rounded-xl text-sm font-semibold text-stone-900 focus:outline-none ${
                  fieldErrors.password
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-stone-200 focus:border-stone-900'
                }`}
              />
              {fieldErrors.password && (
                <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.password}</p>
              )}
            </div>

            {/* Date of Birth (Signup Only, Strict 18+ Gate) */}
            {isSignup && (
              <div>
                <div className="flex justify-between items-center">
                  <label
                    htmlFor="dob"
                    className="block text-xs font-bold text-stone-700 uppercase tracking-wider"
                  >
                    Date of Birth
                  </label>
                  <span className="text-[10px] font-mono font-bold text-stone-400">
                    Age: {calculateAge(dob)} years
                  </span>
                </div>
                <input
                  id="dob"
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={`mt-1 block w-full px-4 py-2.5 bg-[#FBF9F5] border-2 rounded-xl text-sm font-semibold text-stone-900 focus:outline-none ${
                    fieldErrors.dob
                      ? 'border-rose-500 focus:border-rose-500'
                      : 'border-stone-200 focus:border-stone-900'
                  }`}
                />
                {fieldErrors.dob ? (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.dob}</p>
                ) : (
                  <p className="mt-1 text-[10px] text-stone-400 font-mono">
                    Strict 18+ requirement (SECURITY A3). DOB is envelope-encrypted on server.
                  </p>
                )}
              </div>
            )}

            {/* Consents (Signup Only) */}
            {isSignup && (
              <div className="pt-2 border-t border-stone-100 space-y-3">
                <span className="block text-xs font-bold text-stone-900 uppercase tracking-wider">
                  Data Consents (PRD Section 4)
                </span>

                <label className="flex items-start space-x-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consents.health_data}
                    onChange={(e) => setConsents({ ...consents, health_data: e.target.checked })}
                    className="mt-0.5 rounded text-stone-900 focus:ring-stone-900"
                  />
                  <div className="text-xs text-stone-600">
                    <span className="font-bold text-stone-900">
                      Health Data Consent (Required):{' '}
                    </span>
                    Process joint injury logs and pain ratings to filter contraindications.
                  </div>
                </label>
                {fieldErrors.health_data && (
                  <p className="text-[11px] font-bold text-rose-600">{fieldErrors.health_data}</p>
                )}

                <label className="flex items-start space-x-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consents.photos}
                    onChange={(e) => setConsents({ ...consents, photos: e.target.checked })}
                    className="mt-0.5 rounded text-stone-900 focus:ring-stone-900"
                  />
                  <div className="text-xs text-stone-600">
                    <span className="font-bold text-stone-900">Progress Photos (Optional): </span>
                    Store encrypted progress photos. Never used for training or analysis in this
                    release.
                  </div>
                </label>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-3.5 px-4 rounded-xl text-sm font-extrabold text-white bg-stone-900 hover:bg-stone-800 disabled:opacity-50 transition shadow-md"
            >
              {loading
                ? isSignup
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isSignup
                  ? 'Create Free Account'
                  : 'Sign In'}
            </button>
          </form>

          {/* Toggle between Login and Signup */}
          <div className="mt-6 text-center text-xs text-stone-500">
            {isSignup ? (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="font-bold text-[#D95338] hover:underline"
                >
                  Sign in
                </button>
              </span>
            ) : (
              <span>
                Don't have an account yet?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="font-bold text-[#D95338] hover:underline"
                >
                  Create free account
                </button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
