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
    <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 shadow-xl text-stone-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge-modify">
              Return-to-Sport Ladder
            </span>
            <span className="text-[10px] font-mono font-bold text-stone-400">REHAB-14</span>
          </div>
          <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
            Functional Milestones
          </h3>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition shadow-sm self-start sm:self-auto"
          >
            + Add Return Stage
          </button>
        )}
      </div>

      <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-6">
        Milestones and unlock criteria are entered by you or your clinician. The system strictly never invents return criteria. Each stage unlocks only upon explicit confirmation.
      </p>

      {/* Stages List */}
      {stages.length === 0 ? (
        <div className="text-center py-8 px-4 rounded-2xl bg-[#FAF8F5] border-2 border-dashed border-stone-200 text-xs text-stone-500">
          No return stages recorded yet. Click &quot;Add Return Stage&quot; to define your progression ladder.
        </div>
      ) : (
        <div className="space-y-4">
          {stages.map((stg, idx) => {
            const isConfirmed = !!stg.confirmedAt;
            return (
              <div
                key={stg.id || idx}
                className={`p-5 rounded-2xl border-2 transition ${
                  isConfirmed
                    ? 'bg-emerald-50/60 border-emerald-300'
                    : 'bg-[#FAF8F5] border-stone-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold ${
                        isConfirmed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-200 text-stone-800'
                      }`}
                    >
                      {stg.position || idx + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-extrabold text-stone-900">
                        {stg.name}
                      </h4>
                      <span className="text-[11px] text-stone-500">
                        Entered by:{' '}
                        <strong className="text-stone-700">
                          {stg.enteredBy === 'clinician_via_user'
                            ? 'Clinician Prescription'
                            : 'User Functional Goal'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {isConfirmed ? (
                    <span className="badge-allow self-start sm:self-auto">
                      ✓ Confirmed on {stg.confirmedAt.slice(0, 10)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={confirmingId === stg.id}
                      onClick={() => handleConfirm(stg.id)}
                      className="px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 transition shadow-sm self-start sm:self-auto"
                    >
                      {confirmingId === stg.id ? 'Confirming...' : 'Confirm Stage Met'}
                    </button>
                  )}
                </div>

                {/* Criteria checklist */}
                <div className="space-y-1.5 pl-9">
                  {(stg.criteria || []).map((crit, cIdx) => (
                    <div key={cIdx} className="flex items-start gap-2 text-xs text-stone-700">
                      <span className={isConfirmed ? 'text-emerald-600 font-bold' : 'text-stone-400'}>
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-7 max-w-md w-full shadow-2xl relative max-h-[90vh] overflow-y-auto text-stone-900">
            <h3 className="text-lg font-extrabold text-stone-900 mb-1">
              Add Return Stage
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Enter functional milestones prescribed by your physio or established for your return.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold mb-3">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveStage} className="space-y-4">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5">
                  Stage Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  placeholder="e.g. Bodyweight squats & brisk walking"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500 mb-1.5">
                  Entered By
                </label>
                <select
                  value={enteredBy}
                  onChange={(e) => setEnteredBy(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 focus:outline-none focus:border-stone-900"
                >
                  <option value="user">User</option>
                  <option value="clinician_via_user">Clinician (via user)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-stone-500">
                    Criteria Checklist <span className="text-rose-500">*</span>
                  </label>
                  {criteriaList.length < 10 && (
                    <button
                      type="button"
                      onClick={handleAddCriteriaRow}
                      className="text-xs text-[#D95338] hover:underline font-bold"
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
                        className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#FAF8F5] border-2 border-stone-200 text-stone-900 placeholder-stone-400 focus:outline-none focus:border-stone-900"
                      />
                      {criteriaList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCriteriaRow(idx)}
                          className="text-stone-400 hover:text-rose-600 p-1 text-sm"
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
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-stone-500 hover:text-stone-900 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 transition shadow-md"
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
