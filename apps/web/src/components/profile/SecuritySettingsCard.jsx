import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function SecuritySettingsCard({ embedded = false }) {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [showDobForm, setShowDobForm] = useState(false);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Email Change State (PRD F1.3)
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [isChangingEmail, setIsChangingEmail] = useState(false);

  // Date of Birth Change State (PRD F1.5)
  const [newDob, setNewDob] = useState('');
  const [dobPassword, setDobPassword] = useState('');
  const [isChangingDob, setIsChangingDob] = useState(false);

  // 2FA TOTP State (PRD F1.6)
  const [isTotpModalOpen, setIsTotpModalOpen] = useState(false);
  const [totpSetupData, setTotpSetupData] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [isSettingUpTotp, setIsSettingUpTotp] = useState(false);

  // Disable 2FA State
  const [isDisableModalOpen, setIsDisableModalOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  // Active Sessions List State (PRD F1.7)
  const [sessions, setSessions] = useState([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const fetchSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const res = await fetch('/api/v1/session/sessions', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      // Offline fallback
    } finally {
      setIsLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleRevokeSession = async (sessionId) => {
    try {
      const res = await fetch(`/api/v1/session/sessions/${sessionId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        showToast('Device session revoked successfully.');
        fetchSessions();
      } else {
        throw new Error('Failed to revoke session');
      }
    } catch {
      showToast('Could not revoke session.', 'error');
    }
  };

  const handleRevokeAllOtherSessions = async () => {
    try {
      const res = await fetch('/api/v1/session/sessions', {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        showToast('All other active sessions have been revoked.');
        fetchSessions();
      } else {
        throw new Error('Failed to revoke other sessions');
      }
    } catch {
      showToast('Could not revoke sessions.', 'error');
    }
  };

  // 1. Password Change
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 10) {
      showToast('New password must be at least 10 characters long.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/v1/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to change password');
      }

      showToast('Password changed successfully! Other active sessions were revoked.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      fetchSessions();
    } catch (err) {
      showToast(err.message || 'Error changing password', 'error');
    } finally {
      setIsChangingPassword(false);
    }
  };

  // 2. Email Change (PRD F1.3)
  const handleChangeEmail = async (e) => {
    e.preventDefault();
    if (!newEmail || !newEmail.includes('@')) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    setIsChangingEmail(true);
    try {
      // Re-authenticate first (S-18)
      const reauthRes = await fetch('/api/v1/auth/reauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: emailPassword })
      });
      if (!reauthRes.ok) {
        const reauthData = await reauthRes.json().catch(() => ({}));
        throw new Error(reauthData.message || 'Password confirmation failed');
      }

      // Submit email change
      const res = await fetch('/api/v1/auth/change-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ newEmail })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to request email change');
      }

      showToast(data.message || 'Verification email sent to new address!');
      setNewEmail('');
      setEmailPassword('');
    } catch (err) {
      showToast(err.message || 'Error changing email', 'error');
    } finally {
      setIsChangingEmail(false);
    }
  };

  // 3. Date of Birth Change (PRD F1.5)
  const handleChangeDob = async (e) => {
    e.preventDefault();
    if (!newDob) {
      showToast('Please select your date of birth.', 'error');
      return;
    }

    setIsChangingDob(true);
    try {
      // Re-authenticate first (S-18)
      const reauthRes = await fetch('/api/v1/auth/reauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: dobPassword })
      });
      if (!reauthRes.ok) {
        const reauthData = await reauthRes.json().catch(() => ({}));
        throw new Error(reauthData.message || 'Password confirmation failed');
      }

      const res = await fetch('/api/v1/auth/change-dob', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ newDob })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update date of birth');
      }

      showToast('Date of birth updated successfully (18+ verified).');
      setNewDob('');
      setDobPassword('');
    } catch (err) {
      showToast(err.message || 'Error updating date of birth', 'error');
    } finally {
      setIsChangingDob(false);
    }
  };

  // 4. TOTP 2FA Setup
  const handleStartTotpSetup = async () => {
    setIsSettingUpTotp(true);
    try {
      const res = await fetch('/api/v1/totp/setup', {
        method: 'POST',
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not initiate 2FA');

      setTotpSetupData(data);
      setIsTotpModalOpen(true);
    } catch (err) {
      showToast(err.message || 'Could not start 2FA setup', 'error');
    } finally {
      setIsSettingUpTotp(false);
    }
  };

  const handleConfirmTotp = async (e) => {
    e.preventDefault();
    if (!totpCode || totpCode.length !== 6) {
      showToast('Please enter the 6-digit code from your authenticator app.', 'error');
      return;
    }

    try {
      const res = await fetch('/api/v1/totp/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          secret: totpSetupData.secret,
          code: totpCode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Invalid 2FA verification code');

      setRecoveryCodes(data.recoveryCodes || []);
      updateProfile({ totpEnabled: true });
      showToast('Two-factor authentication enabled successfully!');
    } catch (err) {
      showToast(err.message || 'Failed to verify 2FA code', 'error');
    }
  };

  const handleDisableTotp = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/totp/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          password: disablePassword,
          code: disableCode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to disable 2FA');

      updateProfile({ totpEnabled: false });
      setIsDisableModalOpen(false);
      setDisablePassword('');
      setDisableCode('');
      showToast('Two-factor authentication disabled.');
    } catch (err) {
      showToast(err.message || 'Failed to disable 2FA', 'error');
    }
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-6 pt-2'
          : 'bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-8'
      }
    >
      {/* Header */}
      {!embedded && (
        <div className="pb-5 border-b border-stone-100">
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
            Security & Access
          </span>
          <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
            Credentials, 2FA & Active Sessions
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Password protection, two-factor authentication, and active device sessions.
          </p>
        </div>
      )}

      {/* 2FA Status Card */}
      <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="text-lg">🔐</span>
            <h4 className="font-bold text-sm text-stone-900">Two-Factor Authentication (TOTP)</h4>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                user?.totpEnabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-stone-200 text-stone-600'
              }`}
            >
              {user?.totpEnabled ? 'Active (Protected)' : 'Disabled'}
            </span>
          </div>
          <p className="text-xs text-stone-500 max-w-md">
            Requires a 6-digit code from Google Authenticator, Authy, or 1Password when logging in
            from new devices.
          </p>
        </div>

        {user?.totpEnabled ? (
          <button
            type="button"
            onClick={() => setIsDisableModalOpen(true)}
            className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition shrink-0"
          >
            Disable 2FA
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartTotpSetup}
            disabled={isSettingUpTotp}
            className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm shrink-0"
          >
            {isSettingUpTotp ? 'Loading setup...' : 'Enable 2FA →'}
          </button>
        )}
      </div>

      {/* Password Change Section */}
      <form onSubmit={handleChangePassword} className="space-y-4 pt-2 border-t border-stone-100">
        <h4 className="text-sm font-bold text-stone-900">Change Password</h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-600">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-600">New Password (10+ chars)</label>
            <input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-600">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={10}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isChangingPassword || !currentPassword || !newPassword}
            className="px-5 py-2 rounded-xl border border-stone-300 hover:border-stone-400 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-800 text-xs font-bold transition"
          >
            {isChangingPassword ? 'Updating password...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Secondary Account Updates (Collapsed by default) */}
      <div className="pt-2 border-t border-stone-100 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowEmailForm((v) => !v)}
            aria-expanded={showEmailForm}
            className="px-3.5 py-1.5 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:border-stone-900 transition"
          >
            {showEmailForm ? 'Hide Email Change' : 'Change Account Email'}
          </button>
          <button
            type="button"
            onClick={() => setShowDobForm((v) => !v)}
            aria-expanded={showDobForm}
            className="px-3.5 py-1.5 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:border-stone-900 transition"
          >
            {showDobForm ? 'Hide Date of Birth' : 'Update Date of Birth'}
          </button>
        </div>

        {(showEmailForm || showDobForm) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {showEmailForm && (
              <form
                onSubmit={handleChangeEmail}
                className="space-y-3 bg-stone-50/50 p-4 rounded-2xl border border-stone-200"
              >
                <h4 className="text-xs font-bold text-stone-900">Change Account Email</h4>
                <p className="text-[11px] text-stone-500">
                  Sends a verification link to your new address. Old email keeps working until
                  verified.
                </p>
                <div className="space-y-2">
                  <input
                    type="email"
                    required
                    placeholder="new.email@example.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
                  />
                  <input
                    type="password"
                    required
                    placeholder="Current password (to confirm)"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isChangingEmail || !newEmail || !emailPassword}
                  className="w-full py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold transition"
                >
                  {isChangingEmail ? 'Sending verification...' : 'Send Email Verification Link'}
                </button>
              </form>
            )}

            {showDobForm && (
              <form
                onSubmit={handleChangeDob}
                className="space-y-3 bg-stone-50/50 p-4 rounded-2xl border border-stone-200"
              >
                <h4 className="text-xs font-bold text-stone-900">Update Date of Birth</h4>
                <p className="text-[11px] text-stone-500">
                  Re-runs 18+ age verification. Encrypted at rest using your personal key.
                </p>
                <div className="space-y-2">
                  <input
                    type="date"
                    required
                    value={newDob}
                    onChange={(e) => setNewDob(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
                  />
                  <input
                    type="password"
                    required
                    placeholder="Current password (to confirm)"
                    value={dobPassword}
                    onChange={(e) => setDobPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isChangingDob || !newDob || !dobPassword}
                  className="w-full py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-bold transition"
                >
                  {isChangingDob ? 'Updating date of birth...' : 'Update Date of Birth (18+)'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Active Devices & Sessions List */}
      <div className="pt-2 border-t border-stone-100 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-stone-900">Active Devices &amp; Sessions</h4>
            <p className="text-xs text-stone-500">
              Manage your logged-in browsers and revoke suspicious or inactive devices.
            </p>
          </div>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={handleRevokeAllOtherSessions}
              className="px-3.5 py-1.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition self-start sm:self-auto"
            >
              Revoke All Other Sessions
            </button>
          )}
        </div>

        {isLoadingSessions ? (
          <div className="text-xs font-mono text-stone-400 p-4">Loading active sessions...</div>
        ) : sessions.length === 0 ? (
          <div className="p-4 bg-stone-50 rounded-2xl text-xs text-stone-500 font-mono">
            1 active session (current browser)
          </div>
        ) : (
          <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden bg-white text-xs">
            {sessions.map((sess) => (
              <div
                key={sess.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-stone-900">
                      {sess.user_agent ? sess.user_agent.split(' ')[0] : 'Web Browser'}
                    </span>
                    {sess.is_current && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                        Current Device
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-stone-400 font-mono">
                    Last active: {new Date(sess.last_seen_at || sess.created_at).toLocaleString()}
                  </div>
                </div>

                {!sess.is_current && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(sess.id)}
                    className="px-3 py-1 rounded-lg border border-stone-200 hover:border-rose-300 hover:text-rose-600 text-stone-600 text-xs font-bold transition self-end sm:self-auto"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TOTP Setup Modal */}
      {isTotpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-stone-100 pb-3">
              <h3 className="font-extrabold text-stone-900 text-base">
                Setup 2-Factor Authentication
              </h3>
              <button
                onClick={() => {
                  setIsTotpModalOpen(false);
                  setRecoveryCodes([]);
                  setTotpCode('');
                }}
                className="text-stone-400 hover:text-stone-700 text-sm font-mono p-1"
              >
                ✕
              </button>
            </div>

            {recoveryCodes.length === 0 ? (
              <form onSubmit={handleConfirmTotp} className="space-y-4">
                <p className="text-xs text-stone-600 leading-relaxed">
                  1. Scan or manually enter this secret into your authenticator app (Google
                  Authenticator, Authy, etc.):
                </p>

                <div className="p-3 bg-stone-100 rounded-xl text-center font-mono text-xs font-bold tracking-widest text-stone-800 select-all border border-stone-200">
                  {totpSetupData?.secret}
                </div>

                <div className="space-y-1.5 pt-2">
                  <label className="text-xs font-bold text-stone-700">
                    2. Enter the 6-digit code shown in your app
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full text-center tracking-widest font-mono text-lg font-bold py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-stone-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTotpModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs shadow-sm hover:bg-stone-800"
                  >
                    Verify & Enable
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-semibold rounded-xl">
                  ✓ Two-Factor Authentication is now active!
                </div>

                <p className="text-xs text-stone-600">
                  Save these <strong>emergency recovery codes</strong>. Each can be used once if you
                  lose access to your authenticator:
                </p>

                <div className="grid grid-cols-2 gap-2 p-3 bg-stone-50 rounded-xl border font-mono text-xs font-bold text-stone-800">
                  {recoveryCodes.map((code, idx) => (
                    <div key={idx} className="p-1">
                      {code}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsTotpModalOpen(false);
                    setRecoveryCodes([]);
                    setTotpCode('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-stone-900 text-white font-bold text-xs"
                >
                  I Have Saved My Recovery Codes
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Disable 2FA Modal */}
      {isDisableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border-2 border-stone-900 rounded-[28px] max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-stone-900 text-base">
              Disable Two-Factor Authentication
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              To disable 2FA, please enter your password and current 6-digit TOTP code.
            </p>

            <form onSubmit={handleDisableTotp} className="space-y-3">
              <input
                type="password"
                required
                placeholder="Password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
              <input
                type="text"
                maxLength={6}
                required
                placeholder="6-digit code"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-mono text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-stone-900"
              />

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDisableModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-rose-600 text-white text-xs font-bold rounded-lg shadow-sm hover:bg-rose-700"
                >
                  Confirm Disable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
