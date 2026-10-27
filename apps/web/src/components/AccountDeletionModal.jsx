import React, { useState } from 'react';

/**
 * AccountDeletionModal
 * Handles account deletion with 7-day grace window & crypto-shredding warning (PROG-05, S-64).
 */
export default function AccountDeletionModal({
  isOpen,
  onClose,
  totpEnabled = false,
  pendingDeletionDate = null,
  onDeletionUpdated
}) {
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [scheduledFor, setScheduledFor] = useState(pendingDeletionDate);

  if (!isOpen) return null;

  const handleScheduleDeletion = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/me', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          totpCode: totpEnabled ? totpCode : undefined
        })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to schedule account deletion');
      }

      const result = await res.json();
      setScheduledFor(result.deletionScheduledFor);
      if (onDeletionUpdated) onDeletionUpdated(result.deletionScheduledFor);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelDeletion = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/me/deletion/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to cancel account deletion');
      }

      setScheduledFor(null);
      if (onDeletionUpdated) onDeletionUpdated(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Delete Account"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚠️</span>
            <h2 className="text-lg font-bold text-red-400">Account Deletion</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
            {error}
          </div>
        )}

        {scheduledFor ? (
          <div className="mt-4 space-y-4">
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-sm">
              <p className="font-semibold">Deletion Grace Window Active</p>
              <p className="mt-1 text-slate-300">
                Your account is scheduled for permanent deletion and crypto-shredding on:
              </p>
              <p className="mt-2 text-base font-mono text-white font-bold">
                {new Date(scheduledFor).toLocaleString()}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                You can cancel this request anytime before this date to retain your data.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCancelDeletion}
                disabled={loading}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg shadow-sm"
              >
                {loading ? 'Cancelling...' : 'Cancel Deletion Request'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleScheduleDeletion} className="mt-4 space-y-4">
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-slate-300 space-y-2">
              <p className="font-semibold text-red-400">7-Day Grace Window & Crypto-Shredding:</p>
              <p>
                When scheduled, you have <strong>7 days</strong> to change your mind and cancel.
                After 7 days, your account data key (DEK) will be permanently destroyed.
              </p>
              <p className="text-slate-400">
                All encrypted health notes, pain logs, and check-ins will be rendered unrecoverable
                even in backups. Your photos and media will be hard-deleted from storage.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1" htmlFor="delete-password">
                Confirm Password
              </label>
              <input
                id="delete-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-red-500"
              />
            </div>

            {totpEnabled && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1" htmlFor="delete-totp">
                  Two-Factor Authentication Code (6 digits)
                </label>
                <input
                  id="delete-totp"
                  type="text"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white font-mono focus:outline-none focus:border-red-500"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !password}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg shadow-sm"
              >
                {loading ? 'Scheduling...' : 'Schedule Account Deletion'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
