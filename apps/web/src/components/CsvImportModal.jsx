import React, { useState } from 'react';

/**
 * CsvImportModal
 * CSV workout history import with validation preview and error report (PLAT-07).
 */
export default function CsvImportModal({ isOpen, onClose, onImportCommitted }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = async (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    setLoading(true);
    setError(null);
    setPreview(null);
    setSuccess(false);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await fetch('/api/v1/imports/workouts', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to preview CSV file');
      }

      const previewData = await res.json();
      setPreview(previewData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview || !preview.id) return;
    setCommitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/imports/workouts/${preview.id}/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to commit workout import');
      }

      setSuccess(true);
      if (onImportCommitted) onImportCommitted(preview);
    } catch (err) {
      setError(err.message);
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import Workouts CSV"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl text-slate-100 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xl">📥</span>
            <h2 className="text-lg font-bold text-white">Import Workouts from CSV</h2>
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

        <div className="overflow-y-auto py-4 space-y-4 grow">
          <p className="text-sm text-slate-300">
            Import past workout sets into your log. CSV should include columns:{' '}
            <code className="text-blue-400 font-mono text-xs">
              date, exercise_name, set_number, weight_kg, reps, [rpe]
            </code>
          </p>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
              {error}
            </div>
          )}

          {success ? (
            <div className="p-6 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-center space-y-3">
              <span className="text-4xl">🎉</span>
              <h3 className="text-lg font-semibold text-emerald-400">Import Completed!</h3>
              <p className="text-sm text-slate-300">
                Successfully imported <strong>{preview?.valid}</strong> workout sets into your
                training history.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-lg"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Dropzone */}
              <div className="border-2 border-dashed border-slate-700 hover:border-blue-500/60 rounded-xl p-6 text-center transition-colors">
                <input
                  type="file"
                  id="csv-file-input"
                  accept=".csv,text/csv"
                  onChange={(e) => handleFileChange(e.target.files[0])}
                  className="hidden"
                />
                <label htmlFor="csv-file-input" className="cursor-pointer block">
                  <span className="text-3xl block mb-2">📄</span>
                  <p className="text-sm font-medium text-slate-200">
                    {file ? file.name : 'Click to select or drop CSV workout file'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Up to 5 MB (50,000 rows max)</p>
                </label>
              </div>

              {loading && (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-400 text-sm">
                  <svg className="animate-spin h-5 w-5 text-blue-500" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Validating CSV rows...</span>
                </div>
              )}

              {preview && !loading && (
                <div className="space-y-4">
                  {/* Summary badges */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/60 text-center">
                      <p className="text-xs text-slate-400">Total Rows</p>
                      <p className="text-xl font-bold text-white mt-1">{preview.rows}</p>
                    </div>
                    <div className="bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/20 text-center">
                      <p className="text-xs text-emerald-400 font-medium">Valid Sets</p>
                      <p className="text-xl font-bold text-emerald-400 mt-1">{preview.valid}</p>
                    </div>
                    <div className="bg-amber-500/10 p-3 rounded-lg border border-amber-500/20 text-center">
                      <p className="text-xs text-amber-400 font-medium">Errors Flagged</p>
                      <p className="text-xl font-bold text-amber-400 mt-1">{preview.errors.length}</p>
                    </div>
                  </div>

                  {/* Errors table if any */}
                  {preview.errors.length > 0 && (
                    <div className="border border-slate-800 rounded-lg overflow-hidden">
                      <div className="bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-300">
                        Row Validation Errors (these rows will be skipped):
                      </div>
                      <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/60 text-xs">
                        {preview.errors.map((err, i) => (
                          <div key={i} className="px-3 py-1.5 flex items-start gap-3 bg-slate-900/40">
                            <span className="font-mono text-amber-400 shrink-0 font-medium">
                              Row {err.row}
                            </span>
                            <span className="text-slate-300">{err.issue}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {!success && (
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCommit}
              disabled={committing || !preview || preview.valid === 0}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg shadow-sm"
            >
              {committing
                ? 'Importing...'
                : `Commit Import (${preview ? preview.valid : 0} sets)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
