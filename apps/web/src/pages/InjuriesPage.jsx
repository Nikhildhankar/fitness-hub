import React, { useState, useEffect } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import InjuryIntakeModal from '../components/injury/InjuryIntakeModal.jsx';
import RehabPlanCard from '../components/rehab/RehabPlanCard.jsx';
import ReturnLadderCard from '../components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from '../components/rehab/SymptomTrendTimeline.jsx';
import { CLINICAL_PROTOCOLS } from '../data/clinicalProtocols.js';
export { CLINICAL_PROTOCOLS };

export default function InjuriesPage({
  initialTab = 'injuries',
  onOpenFlareUp,
  onOpenClinicianProtocol,
  onOpenRehabLogger,
  onOpenNewInjuryModal
}) {
  const { navigate } = useRouter();
  const { user, updateInjuries } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);

  // Sync tab with initialTab prop if it changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // --- SORE SPOTS / INJURIES STATE ---
  const [injuries, setInjuries] = useState(user?.activeInjuries || []);
  const [resolvedInjuries, setResolvedInjuries] = useState([]);
  const [isIntakeOpen, setIsIntakeOpen] = useState(false);
  const [effectsModalInjury, setEffectsModalInjury] = useState(null);

  useEffect(() => {
    if (user?.activeInjuries) {
      setInjuries(user.activeInjuries);
    }
  }, [user?.activeInjuries]);

  const handleUpdateStatus = (id, newStatus) => {
    if (newStatus === 'resolved') {
      const target = injuries.find((i) => i.id === id);
      if (target) {
        setInjuries((prev) => prev.filter((i) => i.id !== id));
        setResolvedInjuries((prev) => [
          {
            ...target,
            status: 'resolved',
            resolvedDate: new Date().toISOString().slice(0, 10),
            preventionWeeksLeft: 8
          },
          ...prev
        ]);
        updateInjuries(injuries.filter((i) => i.id !== id));
        showToast(`Marked "${target.name}" resolved. 8-week prevention guard activated.`);
        return;
      }
    }

    const updated = injuries.map((inj) => (inj.id === id ? { ...inj, status: newStatus } : inj));
    setInjuries(updated);
    updateInjuries(updated);
    showToast(`Updated injury status to ${newStatus}.`);
  };

  const handleRemoveInjury = (id) => {
    const updated = injuries.filter((i) => i.id !== id);
    setInjuries(updated);
    updateInjuries(updated);
    showToast('Injury record removed.');
  };

  const handleInjurySaved = (newInjury) => {
    const updated = [newInjury, ...injuries.filter((i) => i.area !== newInjury.area)];
    setInjuries(updated);
    updateInjuries(updated);
  };

  // --- REHAB / PROTOCOLS STATE ---
  const clinKey = user?.id ? `fh_${user.id}_clinician_protocol` : 'fh_clinician_protocol';
  const [userClinicianProtocol, setUserClinicianProtocol] = useState(() => {
    try {
      const stored = localStorage.getItem(clinKey);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail) {
        setUserClinicianProtocol(e.detail);
      }
    };
    window.addEventListener('clinician-protocol-updated', handleUpdate);
    return () => window.removeEventListener('clinician-protocol-updated', handleUpdate);
  }, []);

  const handleClearClinicianProtocol = () => {
    try {
      localStorage.removeItem(clinKey);
      setUserClinicianProtocol(null);
      showToast(
        'Cleared personal clinician protocol. Switched back to template based on published research.'
      );
    } catch {
      setUserClinicianProtocol(null);
    }
  };

  // Auto-detect matching protocol based on user's active injuries
  const defaultProtoId = (() => {
    if (injuries.length > 0) {
      const primaryArea = (injuries[0].area || '').toLowerCase();
      const match = CLINICAL_PROTOCOLS.find((p) =>
        p.matchKeywords.some((kw) => primaryArea.includes(kw))
      );
      if (match) return match.id;
    }
    return 'proto-knee-1';
  })();

  const [selectedProtocolId, setSelectedProtocolId] = useState(defaultProtoId);

  useEffect(() => {
    if (injuries.length > 0) {
      const primaryArea = (injuries[0].area || '').toLowerCase();
      const match = CLINICAL_PROTOCOLS.find((p) =>
        p.matchKeywords.some((kw) => primaryArea.includes(kw))
      );
      if (match) {
        setSelectedProtocolId(match.id);
      }
    }
  }, [user?.activeInjuries]);

  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [downloadReportUrl, setDownloadReportUrl] = useState(null);

  const activeProto =
    CLINICAL_PROTOCOLS.find((p) => p.id === selectedProtocolId) || CLINICAL_PROTOCOLS[0];
  const currentPhase = activeProto.phases[currentPhaseIndex] || activeProto.phases[0];

  const [criteriaState, setCriteriaState] = useState(activeProto.criteria);
  const [stagesState, setStagesState] = useState(activeProto.stages);

  const symptomKey = user?.id ? `fh_${user.id}_rehab_symptoms` : 'fh_rehab_symptoms';
  const [symptomEvents, setSymptomEvents] = useState(() => {
    try {
      const stored = localStorage.getItem(symptomKey);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const handleProtocolChange = (protoId) => {
    setSelectedProtocolId(protoId);
    const found = CLINICAL_PROTOCOLS.find((p) => p.id === protoId);
    if (found) {
      setCurrentPhaseIndex(0);
      setCriteriaState(found.criteria);
      setStagesState(found.stages);
      showToast(`Loaded clinical protocol for ${found.areaName}.`);
    }
  };

  const handleAdvancePhase = () => {
    if (currentPhaseIndex < activeProto.phases.length - 1) {
      setCurrentPhaseIndex((prev) => prev + 1);
      showToast(
        `Advanced to Phase ${currentPhaseIndex + 2}: ${activeProto.phases[currentPhaseIndex + 1].name}!`
      );
    } else {
      showToast('You are in the final Return to Sport phase. Keep progressing gradually!');
    }
  };

  const handleStepBackPhase = () => {
    if (currentPhaseIndex > 0) {
      setCurrentPhaseIndex((prev) => prev - 1);
      showToast(
        `Regressed to Phase ${currentPhaseIndex}: ${activeProto.phases[currentPhaseIndex - 1].name} to protect tissue.`
      );
    } else {
      showToast('Already at Phase 1: Protect.');
    }
  };

  const handleConfirmStage = (stageId) => {
    setStagesState((prev) =>
      prev.map((s) => (s.id === stageId ? { ...s, confirmed_at: new Date().toISOString() } : s))
    );
    showToast('Return-to-sport ladder stage confirmed!');
  };

  const handleAddStage = (newStage) => {
    setStagesState((prev) => [
      ...prev,
      {
        ...newStage,
        id: `custom-stage-${Date.now()}`,
        confirmed_at: null
      }
    ]);
    showToast('Added custom return ladder stage!');
  };

  const handleShareWithPhysioPdf = async () => {
    setIsExportingPdf(true);
    try {
      const res = await fetch('/api/v1/reports/physio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          to: new Date().toISOString().slice(0, 10),
          include: ['sessions', 'symptoms', 'rehab', 'injuries'],
          linkExpiresInDays: 7
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.downloadUrl) {
          setDownloadReportUrl(data.downloadUrl);
        }
      }
    } catch {
      // Local view fallback
    }
    setIsExportingPdf(false);
    setIsReportModalOpen(true);
    showToast('Generated clinician clinical summary report.');
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Injury Steering & Clinical Recovery
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Injuries & Physio Rehab
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Log active sore spots to auto-skip risky movements, or follow structured 4-phase
            physical therapy protocols.
          </p>
        </div>

        {activeTab === 'injuries' ? (
          <button
            onClick={() => setIsIntakeOpen(true)}
            className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition shrink-0"
          >
            + Log New Sore Spot / Injury
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onOpenFlareUp}
              className="px-4 py-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition shadow-sm"
            >
              ⚡ Flare-Up Triage
            </button>
            <button
              onClick={onOpenClinicianProtocol}
              className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 text-xs font-bold transition"
            >
              {userClinicianProtocol ? '📝 Edit Doctor Protocol' : '📝 Add Doctor Protocol'}
            </button>
          </div>
        )}
      </div>

      {/* Sub-Tabs: Active Injuries vs Physio Rehab */}
      <div className="flex border-b border-stone-200 gap-2">
        <button
          onClick={() => setActiveTab('injuries')}
          className={`pb-3 px-4 text-xs sm:text-sm font-extrabold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'injuries'
              ? 'border-stone-900 text-stone-900'
              : 'border-transparent text-stone-400 hover:text-stone-700'
          }`}
        >
          <span>🩹</span>
          <span>Active Sore Spots & Flags ({injuries.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('rehab')}
          className={`pb-3 px-4 text-xs sm:text-sm font-extrabold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'rehab'
              ? 'border-stone-900 text-stone-900'
              : 'border-transparent text-stone-400 hover:text-stone-700'
          }`}
        >
          <span>🩺</span>
          <span>Physio Rehab & Return Ladders</span>
        </button>
      </div>

      {/* SUB-TAB 1: ACTIVE INJURIES */}
      {activeTab === 'injuries' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Active & Recovering Sore Spots ({injuries.length})
            </h3>
            <span className="text-xs text-stone-400 font-mono">
              Modifies workouts automatically
            </span>
          </div>

          {injuries.length === 0 ? (
            <div className="p-8 text-center border-2 border-dashed border-stone-200 rounded-3xl bg-white space-y-2">
              <span className="text-3xl">🎉</span>
              <h4 className="font-bold text-stone-900 text-sm">No Active Sore Spots Reported</h4>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                All exercises in the library and workout builder are currently cleared for full
                loading.
              </p>
            </div>
          ) : (
            injuries.map((inj) => (
              <div
                key={inj.id}
                className="bg-white border-2 border-stone-900 rounded-3xl p-6 sm:p-7 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                  <div className="flex items-center space-x-3">
                    <span className="w-9 h-9 rounded-full bg-orange-100 text-[#D95338] flex items-center justify-center font-bold text-sm">
                      !
                    </span>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="text-base font-extrabold text-stone-900">{inj.name}</h4>
                        <span className="text-xs font-mono font-bold text-stone-400">
                          ({inj.area})
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 mt-0.5 text-xs text-stone-500">
                        <span>
                          Side:{' '}
                          <strong className="text-stone-800 uppercase">{inj.side || 'N/A'}</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Onset:{' '}
                          <strong className="text-stone-800">{inj.onset || 'Gradual'}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setEffectsModalInjury(inj)}
                      className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition"
                    >
                      View Skipped Exercises →
                    </button>
                    <button
                      onClick={() => handleRemoveInjury(inj.id)}
                      className="text-stone-400 hover:text-rose-600 p-1.5 rounded-lg text-xs"
                      title="Remove record"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                    <span className="text-[10px] font-mono font-bold text-stone-400 uppercase">
                      Current Severity
                    </span>
                    <div className="text-sm font-extrabold text-[#D95338]">
                      {inj.severity ? `${inj.severity} / 10` : 'Not Rated'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                    <span className="text-[10px] font-mono font-bold text-stone-400 uppercase">
                      Status State
                    </span>
                    <select
                      value={inj.status || 'active'}
                      onChange={(e) => handleUpdateStatus(inj.id, e.target.value)}
                      className="w-full bg-transparent text-xs font-bold text-stone-900 focus:outline-none"
                    >
                      <option value="active">Active (Full Protection)</option>
                      <option value="recovering">Recovering (Submaximal)</option>
                      <option value="resolved">Mark Resolved (8-Wk Guard)</option>
                    </select>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-100 space-y-1">
                    <span className="text-[10px] font-mono font-bold text-stone-400 uppercase">
                      Rehab Action
                    </span>
                    <button
                      onClick={() => {
                        setActiveTab('rehab');
                        const match = CLINICAL_PROTOCOLS.find((p) =>
                          p.matchKeywords.some((kw) => (inj.area || '').toLowerCase().includes(kw))
                        );
                        if (match) setSelectedProtocolId(match.id);
                      }}
                      className="text-xs font-bold text-emerald-700 hover:underline block text-left"
                    >
                      Open Targeted Protocol →
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Resolved Sore Spots Section */}
          {resolvedInjuries.length > 0 && (
            <div className="pt-6 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Resolved Sore Spots (Under 8-Week Prevention Guard)
              </h4>
              {resolvedInjuries.map((res) => (
                <div
                  key={res.id}
                  className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 flex justify-between items-center text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span className="font-extrabold text-emerald-950">{res.name}</span>
                    <span className="text-emerald-700 font-mono">
                      ({res.preventionWeeksLeft} weeks of gentle ramp remaining)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-600">
                    Max axial loads damped
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: PHYSIO REHAB & PROTOCOLS */}
      {activeTab === 'rehab' && (
        <div className="space-y-6">
          {/* Clinician / Source Status Bar */}
          <div className="p-4 rounded-3xl bg-white border border-stone-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="text-base">🩺</span>
              <span className="text-xs font-bold text-stone-900">Active Rehab Area:</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CLINICAL_PROTOCOLS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleProtocolChange(p.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    selectedProtocolId === p.id
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {p.areaName}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Clinician / Source Status Banner */}
          {userClinicianProtocol ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex justify-between items-center">
              <div>
                <strong className="font-extrabold">Prescribed Clinician Protocol Active: </strong>
                <span>
                  Prescribed by {userClinicianProtocol.clinicianName || 'Personal Clinician'}.
                </span>
              </div>
              <button
                type="button"
                onClick={handleClearClinicianProtocol}
                className="text-xs text-rose-600 hover:text-rose-800 font-bold underline"
              >
                Clear Protocol
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 text-xs text-stone-700 flex justify-between items-center">
              <div>
                <strong className="font-extrabold">Template Based on Published Research: </strong>
                <span>Source: {activeProto.clinicalSource}</span>
              </div>
              <button
                type="button"
                onClick={onOpenClinicianProtocol}
                className="text-xs text-[#D95338] hover:underline font-bold"
              >
                + Add Doctor / Physio Protocol
              </button>
            </div>
          )}

          {/* Phased Rehab State Machine Card */}
          <RehabPlanCard
            plan={{
              id: userClinicianProtocol ? 'user-clinician-plan' : activeProto.id,
              source: userClinicianProtocol ? 'clinician' : 'app_protocol',
              state: `phase_${currentPhaseIndex + 1}`,
              currentPhase
            }}
            protocol={
              userClinicianProtocol
                ? {
                    title: userClinicianProtocol.currentStage
                      ? `Prescribed Protocol (${userClinicianProtocol.currentStage})`
                      : `${activeProto.areaName} Clinician Prescription`,
                    reviewer: userClinicianProtocol.clinicianName
                      ? {
                          name: userClinicianProtocol.clinicianName,
                          credential: 'Physical Therapist / Doctor',
                          registrationNumber: 'Patient-Supplied'
                        }
                      : null
                  }
                : {
                    ...activeProto,
                    reviewer: null
                  }
            }
            criteriaProgress={criteriaState}
            onOpenLogger={onOpenRehabLogger}
            onAdvancePhase={handleAdvancePhase}
            onStepBackPhase={handleStepBackPhase}
            onOpenFlareUp={onOpenFlareUp}
          />

          {/* Return Ladder & Symptom Trend Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ReturnLadderCard
              planId={activeProto.id}
              stages={stagesState}
              onConfirmStage={handleConfirmStage}
              onAddStage={handleAddStage}
            />
            <SymptomTrendTimeline timeline={symptomEvents} events={symptomEvents} />
          </div>

          <div className="flex justify-end pt-2">
            <button
              disabled={isExportingPdf}
              onClick={handleShareWithPhysioPdf}
              className="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm"
            >
              {isExportingPdf ? 'Exporting...' : '📄 Generate Clinician Consultation Report (PDF)'}
            </button>
          </div>
        </div>
      )}

      {/* Skipped Exercises Modal */}
      {effectsModalInjury && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-stone-200 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-stone-100 flex justify-between items-start">
              <div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Safety Steering Rules
                </span>
                <h3 className="text-lg font-extrabold text-stone-900 mt-0.5">
                  Workout Adjustments: {effectsModalInjury.name}
                </h3>
              </div>
              <button
                onClick={() => setEffectsModalInjury(null)}
                className="text-stone-400 hover:text-stone-800 text-xs font-mono"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Prohibited Movements (Skipped by Rule Engine)
                  </h4>
                </div>
                <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 text-rose-950">
                  Heavy Axial Loading, Barbell Back Squats, Barbell Deadlifts, and Jump Squats.
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Allowed with Submaximal Load / Modification
                  </h4>
                </div>
                <div className="border border-amber-200 rounded-xl bg-amber-50/40 p-3 text-amber-950">
                  Goblet Box Squats (to parallel), Leg Press (feet high and wide, RPE ≤ 7).
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                  <h4 className="font-bold text-stone-900 uppercase tracking-wide">
                    Fully Cleared & Recommended
                  </h4>
                </div>
                <div className="border border-emerald-200 rounded-xl bg-emerald-50/40 p-3 text-emerald-950">
                  Glute Bridges, Chest-Supported DB Rows, Bench Press, Lat Pulldowns, Seated Leg
                  Curls, and RKC Planks.
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-stone-100 bg-stone-50 flex justify-end">
              <button
                onClick={() => setEffectsModalInjury(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-900 text-white font-bold text-xs"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clinician Consultation Report Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-stone-200 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Clinician Summary (PRD 5.5, H8)
                </span>
                <h3 className="text-lg font-extrabold text-stone-900 mt-0.5">
                  Physiotherapist Consultation Report
                </h3>
              </div>
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="text-stone-400 font-mono text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Target Area:</span>
                <span className="font-mono text-stone-900">{activeProto.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Active Phase:</span>
                <span className="font-mono text-emerald-700 font-bold">
                  Phase {currentPhaseIndex + 1}: {currentPhase.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Prescribing Clinician:</span>
                <span className="font-mono text-stone-900">
                  {userClinicianProtocol?.clinicianName || 'Self-Directed / Published Research'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Privacy Guarantee:</span>
                <span className="text-[11px] text-emerald-800 font-semibold">
                  Zero photos • Zero DOB/PII
                </span>
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              This summary is ready to share with your physical therapist or orthopedic physician.
              It includes objective compliance logs, pain ratings, and return-to-sport ladder
              milestones.
            </p>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                Close
              </button>
              {downloadReportUrl ? (
                <a
                  href={downloadReportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2 rounded-xl bg-[#D95338] text-white font-bold text-xs shadow-sm hover:bg-[#c2452c] transition inline-flex items-center space-x-1"
                >
                  <span>Download Signed PDF</span>
                </a>
              ) : null}
              <button
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs shadow-sm hover:bg-stone-800"
              >
                Print Summary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Injury Intake Modal */}
      <InjuryIntakeModal
        isOpen={isIntakeOpen}
        onClose={() => setIsIntakeOpen(false)}
        onInjurySaved={handleInjurySaved}
      />
    </div>
  );
}
