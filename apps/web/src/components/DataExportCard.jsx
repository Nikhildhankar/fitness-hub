import React, { useState, useEffect, useCallback } from 'react';

/**
 * DataExportCard
 * Self-service full data export requester and automatic job status poller.
 */
export default function DataExportCard({ onExportRequested, embedded = false }) {
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);

  const handleRequestExport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/me/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to request data export');
      }

      const jobData = await res.json();
      setJob(jobData);
      if (onExportRequested) onExportRequested(jobData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = useCallback(async () => {
    if (!job || !job.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/jobs/${job.id}`);
      if (!res.ok) {
        throw new Error('Failed to check job status');
      }
      const updated = await res.json();
      setJob(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [job]);

  useEffect(() => {
    if (!job?.id || job.status === 'done' || job.status === 'failed') return;
    const timer = setInterval(() => {
      handleCheckStatus();
    }, 3000);
    return () => clearInterval(timer);
  }, [job?.id, job?.status, handleCheckStatus]);

  return (
    <div
      className={
        embedded
          ? 'text-stone-900'
          : 'bg-white border-2 border-stone-200 hover:border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-sm text-stone-900 transition-all'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          {!embedded && (
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Data Portability
            </span>
          )}
          <h3 className="text-base sm:text-lg font-extrabold text-stone-900 flex items-center gap-2 mt-0.5">
            <span>📦</span> Export Your Data
          </h3>
          <p className="text-xs text-stone-600 mt-1 max-w-xl leading-relaxed">
            Download a full, private archive of your account data: decrypted profile, all workout
            sets, pain logs, check-ins, and original progress photos in a ZIP bundle.
          </p>
        </div>
        <span className="badge-allow text-[10px] shrink-0">24h Signed Link</span>
      </div>

      {error && (
        <div className="mt-4 p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {job && (
        <div className="mt-5 p-4 rounded-2xl bg-[#FAF8F5] border-2 border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  job.status === 'done'
                    ? 'bg-emerald-500'
                    : job.status === 'failed'
                      ? 'bg-rose-500'
                      : 'bg-amber-500 animate-pulse'
                }`}
              />
              <span className="text-xs font-bold capitalize text-stone-900">
                Status: {job.status}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              Job ID: <code className="text-stone-800 font-mono">{job.id}</code>
            </p>
            {job.expiresAt && (
              <p className="text-[11px] text-stone-500">
                Link expires: {new Date(job.expiresAt).toLocaleString()}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {job.status === 'done' && job.downloadUrl ? (
              <a
                href={job.downloadUrl}
                download="fitness-hub-export.zip"
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-full shadow-md transition-colors flex items-center gap-1.5"
              >
                <span>⬇️</span> Download ZIP Archive
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCheckStatus}
                disabled={loading}
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold rounded-full transition-colors"
              >
                {loading ? 'Checking...' : 'Refresh Status'}
              </button>
            )}
          </div>
        </div>
      )}

      {!job && (
        <div className="mt-5">
          <button
            type="button"
            onClick={handleRequestExport}
            disabled={loading}
            className="px-6 py-2.5 bg-stone-950 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs rounded-full shadow-md transition-all flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Generating Export...</span>
              </>
            ) : (
              <>
                <span>📦</span>
                <span>Request Data Export</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
