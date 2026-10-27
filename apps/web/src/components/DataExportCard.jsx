import React, { useState } from 'react';

/**
 * DataExportCard
 * Self-service full data export requester and download status (PROG-05, S-63).
 *
 * Packages profile, injuries, workouts, check-ins, and photos into a ZIP archive.
 * Presigned download link is signed and valid for 24 hours.
 */
export default function DataExportCard({ onExportRequested }) {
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

  const handleCheckStatus = async () => {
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
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-slate-100">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <span>📦</span> Export Your Data
          </h3>
          <p className="text-sm text-slate-400 mt-1 max-w-xl">
            Download a full, private archive of your account data: decrypted profile,
            all workout sets, pain logs, check-ins, and original progress photos in a ZIP bundle.
          </p>
        </div>
        <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
          24h Signed Link
        </span>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
          {error}
        </div>
      )}

      {job && (
        <div className="mt-5 p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  job.status === 'done'
                    ? 'bg-emerald-400'
                    : job.status === 'failed'
                    ? 'bg-red-400'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className="text-sm font-medium capitalize text-slate-200">
                Status: {job.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Job ID: <code className="text-slate-300 font-mono">{job.id}</code>
            </p>
            {job.expiresAt && (
              <p className="text-xs text-slate-400">
                Link expires: {new Date(job.expiresAt).toLocaleString()}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {job.status === 'done' && job.downloadUrl ? (
              <a
                href={job.downloadUrl}
                download="fitness-hub-export.zip"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                <span>⬇️</span> Download ZIP Archive
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCheckStatus}
                disabled={loading}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium rounded-lg transition-colors"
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
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium text-sm rounded-lg shadow-md transition-all flex items-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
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
