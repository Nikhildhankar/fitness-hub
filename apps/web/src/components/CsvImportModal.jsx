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
      className="fh-modal-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
    >
      <div className="fh-modal-in bg-white border-2 border-stone-900 rounded-[28px] max-w-2xl w-full p-6 sm:p-8 shadow-2xl text-stone-900 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b-2 border-stone-100 shrink-0">
          <div className="flex items-center gap-2">
            <span className="badge-allow text-[10px]">PLAT-07</span>
            <h2 className="text-xl font-extrabold text-stone-900">Import Workouts from CSV</h2>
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

        <div className="overflow-y-auto py-4 space-y-4 grow">
          <p className="text-xs text-stone-600 leading-relaxed">
            Import past workout sets into your log. CSV should include columns:{' '}
            <code className="text-[#D95338] font-mono text-[11px] bg-[#FAF8F5] px-1.5 py-0.5 rounded border border-stone-200">
              date, exercise_name, set_number, weight_kg, reps, [rpe]
            </code>
          </p>

          {error && (
            <div className="p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs text-rose-800 font-medium">
              {error}
            </div>
          )}

          {success ? (
            <div className="p-8 bg-emerald-50 border-2 border-emerald-300 rounded-2xl text-center space-y-3">
              <span className="text-4xl block">🎉</span>
              <h3 className="text-lg font-extrabold text-emerald-950">Import Completed!</h3>
              <p className="text-xs text-stone-700">
                Successfully imported <strong className="text-stone-950">{preview?.valid}</strong>{' '}
                workout sets into your training history.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 bg-stone-950 hover:bg-stone-800 text-white font-bold text-xs rounded-full transition shadow-md"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Dropzone */}
              <div className="border-2 border-dashed border-stone-300 hover:border-[#D95338] bg-[#FAF8F5] rounded-2xl p-8 text-center transition-colors">
                <input
                  type="file"
                  id="csv-file-input"
                  accept=".csv,text/csv"
                  onChange={(e) => handleFileChange(e.target.files[0])}
                  className="hidden"
                />
                <label htmlFor="csv-file-input" className="cursor-pointer block">
                  <span className="text-3xl block mb-2">📄</span>
                  <p className="text-sm font-bold text-stone-900">
                    {file ? file.name : 'Click to select or drop CSV workout file'}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">Up to 5 MB (50,000 rows max)</p>
                </label>
              </div>

              {loading && (
                <div className="flex items-center justify-center py-6 gap-2 text-stone-600 text-xs font-medium">
                  <svg className="animate-spin h-5 w-5 text-[#D95338]" viewBox="0 0 24 24">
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
                  <span>Validating CSV rows...</span>
                </div>
              )}

              {preview && !loading && (
                <div className="space-y-4">
                  {/* Summary badges */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[#FAF8F5] p-3.5 rounded-2xl border-2 border-stone-200 text-center">
                      <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
                        Total Rows
                      </p>
                      <p className="text-xl font-extrabold text-stone-900 mt-1">{preview.rows}</p>
                    </div>
                    <div className="bg-emerald-50 p-3.5 rounded-2xl border-2 border-emerald-300 text-center">
                      <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-800">
                        Valid Sets
                      </p>
                      <p className="text-xl font-extrabold text-emerald-700 mt-1">
                        {preview.valid}
                      </p>
                    </div>
                    <div className="bg-amber-50 p-3.5 rounded-2xl border-2 border-amber-300 text-center">
                      <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-800">
                        Errors
                      </p>
                      <p className="text-xl font-extrabold text-amber-700 mt-1">
                        {preview.errors.length}
                      </p>
                    </div>
                  </div>

                  {/* Errors table if any */}
                  {preview.errors.length > 0 && (
                    <div className="border-2 border-stone-200 rounded-2xl overflow-hidden">
                      <div className="bg-[#FAF8F5] px-3.5 py-2 text-[11px] font-bold text-stone-700 border-b border-stone-200">
                        Row Validation Errors (these rows will be skipped):
                      </div>
                      <div className="max-h-40 overflow-y-auto divide-y divide-stone-100 text-xs">
                        {preview.errors.map((err, i) => (
                          <div key={i} className="px-3.5 py-2 flex items-start gap-3 bg-white">
                            <span className="font-mono text-amber-700 shrink-0 font-bold">
                              Row {err.row}
                            </span>
                            <span className="text-stone-600">{err.issue}</span>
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
          <div className="flex justify-end gap-3 pt-4 border-t-2 border-stone-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-[#FAF8F5] hover:bg-stone-200 text-stone-600 text-xs font-semibold rounded-full transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleCommit}
              disabled={committing || !preview || preview.valid === 0}
              className="px-6 py-2.5 bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md transition"
            >
              {committing ? 'Importing...' : `Commit Import (${preview ? preview.valid : 0} sets)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
