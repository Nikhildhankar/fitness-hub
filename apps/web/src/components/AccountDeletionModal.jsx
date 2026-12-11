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
      className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
    >
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-lg w-full p-6 sm:p-8 shadow-2xl text-stone-900">
        <div className="flex items-center justify-between pb-4 border-b-2 border-stone-100">
          <div className="flex items-center gap-2.5">
            <span className="badge-skip text-[10px]">Security Control S-64</span>
            <h2 className="text-xl font-extrabold text-stone-900">Account Deletion</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-stone-400 hover:text-stone-900 p-1 rounded-lg transition"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs text-rose-800 font-medium">
            {error}
          </div>
        )}

        {scheduledFor ? (
          <div className="mt-4 space-y-4">
            <div className="p-5 bg-amber-50 border-2 border-amber-300 rounded-2xl text-amber-950 text-xs">
              <p className="font-bold text-sm text-amber-900">Deletion Grace Window Active</p>
              <p className="mt-1 text-stone-700">
                Your account is scheduled for permanent deletion and crypto-shredding on:
              </p>
              <p className="mt-2 text-base font-mono text-stone-900 font-extrabold">
                {new Date(scheduledFor).toLocaleString()}
              </p>
              <p className="mt-2 text-stone-500">
                You can cancel this request anytime before this date to retain your data.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#FAF8F5] border border-stone-200 hover:border-stone-400 text-stone-700 text-xs font-semibold rounded-full transition"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCancelDeletion}
                disabled={loading}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md transition"
              >
                {loading ? 'Cancelling...' : 'Cancel Deletion Request'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleScheduleDeletion} className="mt-4 space-y-4">
            <div className="p-4 bg-rose-50 border-2 border-rose-200 rounded-2xl text-xs text-stone-800 space-y-2">
              <p className="font-bold text-rose-900">7-Day Grace Window & Crypto-Shredding:</p>
              <p className="text-stone-700 leading-relaxed">
                When scheduled, you have <strong className="text-stone-950">7 days</strong> to
                change your mind and cancel. After 7 days, your account data key (DEK) will be
                permanently destroyed.
              </p>
              <p className="text-stone-500 leading-relaxed">
                All encrypted health notes, pain logs, and check-ins will be rendered unrecoverable
                even in backups. Your photos and media will be hard-deleted from storage.
              </p>
            </div>

            <div>
              <label
                className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5"
                htmlFor="delete-password"
              >
                Confirm Password
              </label>
              <input
                id="delete-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border-2 border-stone-200 rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
              />
            </div>

            {totpEnabled && (
              <div>
                <label
                  className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5"
                  htmlFor="delete-totp"
                >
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
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border-2 border-stone-200 rounded-xl text-xs text-stone-900 font-mono placeholder-stone-400 focus:outline-none focus:border-stone-900"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t-2 border-stone-100">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#FAF8F5] hover:bg-stone-200 text-stone-600 text-xs font-semibold rounded-full transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !password}
                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md transition"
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
