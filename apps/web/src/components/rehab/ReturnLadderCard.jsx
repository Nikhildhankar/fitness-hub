import React, { useState } from 'react';

/**
 * ReturnLadderCard (REHAB-14, H10)
 *
 * Return-to-training ladder tracking user- or clinician-entered functional milestones.
 * Strictly inviolable: the app and AI NEVER invent criteria.
 * Stages unlock only upon explicit confirmation.
 */
export default function ReturnLadderCard({
  stages = [],
  onConfirmStage,
  onAddStage,
  canAdd = true,
}) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStageName, setNewStageName] = useState('');
  const [criteriaList, setCriteriaList] = useState([{ label: '' }]);
  const [enteredBy, setEnteredBy] = useState('user');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAddCriteriaRow = () => {
    if (criteriaList.length < 10) {
      setCriteriaList([...criteriaList, { label: '' }]);
    }
  };

  const handleRemoveCriteriaRow = (index) => {
    if (criteriaList.length > 1) {
      setCriteriaList(criteriaList.filter((_, i) => i !== index));
    }
  };

  const handleCriteriaChange = (index, value) => {
    const updated = [...criteriaList];
    updated[index].label = value;
    setCriteriaList(updated);
  };

  const handleSaveStage = async (e) => {
    e.preventDefault();
    const validCriteria = criteriaList.filter(c => c.label.trim().length > 0);
    if (!newStageName.trim()) {
      setErrorMsg('Stage name is required.');
      return;
    }
    if (validCriteria.length === 0) {
      setErrorMsg('At least one functional criterion is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await onAddStage({
        position: stages.length + 1,
        name: newStageName.trim(),
        criteria: validCriteria,
        enteredBy,
      });
      setShowAddModal(false);
      setNewStageName('');
      setCriteriaList([{ label: '' }]);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create return stage.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async (stageId) => {
    setConfirmingId(stageId);
    try {
      await onConfirmStage(stageId);
    } catch (err) {
      alert(err.message || 'Failed to confirm stage completion.');
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-sky-500/10 text-sky-400 border border-sky-500/20">
              Return-to-Sport Ladder
            </span>
            <span className="text-[11px] text-slate-500">REHAB-14</span>
          </div>
          <h3 className="text-lg font-bold text-white">
            Functional Milestones
          </h3>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 transition shadow-lg shadow-sky-600/20 self-start sm:self-auto"
          >
            + Add Return Stage
          </button>
        )}
      </div>

      <p className="text-xs text-slate-400 leading-relaxed mb-6">
        Milestones and unlock criteria are entered by you or your clinician. The system strictly never invents return criteria. Each stage unlocks only upon explicit confirmation.
      </p>

      {/* Stages List */}
      {stages.length === 0 ? (
        <div className="text-center py-8 px-4 rounded-2xl bg-slate-800/40 border border-slate-800 text-xs text-slate-500">
          No return stages recorded yet. Click &quot;Add Return Stage&quot; to define your progression ladder.
        </div>
      ) : (
        <div className="space-y-4">
          {stages.map((stg, idx) => {
            const isConfirmed = !!stg.confirmedAt;
            return (
              <div
                key={stg.id || idx}
                className={`p-5 rounded-2xl border transition ${
                  isConfirmed
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-slate-800/50 border-slate-700/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        isConfirmed
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {stg.position || idx + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        {stg.name}
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        Entered by:{' '}
                        <strong className="text-slate-300">
                          {stg.enteredBy === 'clinician_via_user'
                            ? 'Clinician Prescription'
                            : 'User Functional Goal'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {isConfirmed ? (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 self-start sm:self-auto">
                      ✓ Confirmed on {stg.confirmedAt.slice(0, 10)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={confirmingId === stg.id}
                      onClick={() => handleConfirm(stg.id)}
                      className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-slate-700 hover:bg-emerald-600 disabled:opacity-50 transition self-start sm:self-auto"
                    >
                      {confirmingId === stg.id ? 'Confirming...' : 'Confirm Stage Met'}
                    </button>
                  )}
                </div>

                {/* Criteria checklist */}
                <div className="space-y-1.5 pl-9">
                  {(stg.criteria || []).map((crit, cIdx) => (
                    <div key={cIdx} className="flex items-start gap-2 text-xs text-slate-300">
                      <span className={isConfirmed ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {isConfirmed ? '✓' : '○'}
                      </span>
                      <span>{crit.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Stage Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-white mb-1">
              Add Return Stage
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Enter functional milestones prescribed by your physio or established for your return.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs mb-3">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveStage} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Stage Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  placeholder="e.g. Bodyweight squats & brisk walking"
                  maxLength={120}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Entered By
                </label>
                <select
                  value={enteredBy}
                  onChange={(e) => setEnteredBy(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="user">User</option>
                  <option value="clinician_via_user">Clinician (via user)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Criteria Checklist <span className="text-rose-400">*</span>
                  </label>
                  {criteriaList.length < 10 && (
                    <button
                      type="button"
                      onClick={handleAddCriteriaRow}
                      className="text-[11px] text-sky-400 hover:text-sky-300 font-semibold"
                    >
                      + Add Item
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {criteriaList.map((crit, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={crit.label}
                        onChange={(e) => handleCriteriaChange(idx, e.target.value)}
                        placeholder={`Criterion #${idx + 1} (e.g. 3x15 pain-free reps)`}
                        maxLength={200}
                        className="flex-1 px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      {criteriaList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCriteriaRow(idx)}
                          className="text-slate-500 hover:text-rose-400 p-1 text-sm"
                          aria-label="Remove criterion"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 transition shadow-lg shadow-sky-600/20"
                >
                  {isSubmitting ? 'Saving Stage...' : 'Save Stage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
