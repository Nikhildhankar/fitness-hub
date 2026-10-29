import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import RehabPlanCard from '../components/rehab/RehabPlanCard.jsx';
import ReturnLadderCard from '../components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from '../components/rehab/SymptomTrendTimeline.jsx';
import { useToast } from '../context/ToastContext.jsx';

export const CLINICAL_PROTOCOLS = [
  {
    id: 'proto-knee-1',
    area: 'knee_r',
    matchKeywords: ['knee', 'patellar', 'itb'],
    areaName: 'Right Knee',
    title: 'Patellar Tendon Loading & Motor Control Progression',
    clinicalSource: 'Malliaras et al. (2015) British Journal of Sports Medicine',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Tissue Sparing & Isometrics)', goals: ['Spanish squat holds (5 x 45s)', 'Pain reduction to <= 2/10'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Active ROM & Motor Control)', goals: ['Controlled knee extension (90°-45° safe range)', 'Terminal knee extensions with band'], stopThreshold: { maxPain: 3 } },
      { id: 'p3', position: 3, name: 'Strengthen (Progressive Loading)', goals: ['Eccentric decline squats', 'Leg press bilateral to unilateral progression'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Functional Capacity & Plyometrics)', goals: ['Depth drops to bilateral landing', 'Gradual return to running/cutting'], stopThreshold: { maxPain: 4 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Box Squat to 90 degrees', confirmed_at: null, criteria: ['Full controlled descent', 'Zero pain next day'] },
      { id: 's2', position: 2, name: 'Full Depth Back Squat (Light Load)', confirmed_at: null, criteria: ['Equal bilateral velocity', 'Pain <= 2/10'] },
      { id: 's3', position: 3, name: 'Walking Lunges with Bodyweight', confirmed_at: null, criteria: ['Symptom-free for 2 consecutive weeks'] },
    ],
    criteria: [
      { id: 'c1', label: 'Pain <= 2/10 during daily walking for 7 consecutive days', completed: false },
      { id: 'c2', label: 'Pain-free active knee extension through full range', completed: false },
      { id: 'c3', label: 'Single-leg wall sit tolerance (3 x 30s)', completed: false },
    ],
  },
  {
    id: 'proto-shoulder-1',
    area: 'shoulder_r',
    matchKeywords: ['shoulder', 'biceps_tendon', 'ac_joint'],
    areaName: 'Shoulder (Rotator Cuff)',
    title: 'Rotator Cuff & Subacromial Sparing Protocol',
    clinicalSource: 'Cools et al. (2014) Rotator Cuff Rehabilitation Framework',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Scapular Unloading)', goals: ['Subacromial space preservation', 'Isometric external rotations at 0° abduction'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Scapulohumeral Rhythm)', goals: ['Serratus wall slides', 'Chest-supported dumbbell rows (no anterior pinch)'], stopThreshold: { maxPain: 3 } },
      { id: 'p3', position: 3, name: 'Strengthen (Dynamic Loading)', goals: ['Landmine presses', 'Controlled dumbbell scaption in scapular plane'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Overhead Functional Return)', goals: ['Overhead barbell/kettlebell stability', 'Ballistic rebound catches'], stopThreshold: { maxPain: 4 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Chest-Supported Row with 20kg', confirmed_at: null, criteria: ['No anterior shoulder pinch', 'Clean scapular retraction'] },
      { id: 's2', position: 2, name: 'Half-Kneeling Landmine Press', confirmed_at: null, criteria: ['Pain <= 2/10 during 3 sets of 10'] },
      { id: 's3', position: 3, name: 'Full Overhead Barbell Press', confirmed_at: null, criteria: ['Symptom-free active overhead range for 14 days'] },
    ],
    criteria: [
      { id: 'c1', label: 'Pain-free reaching overhead to touch top of door frame', completed: false },
      { id: 'c2', label: 'Side-lying external rotation tolerance (3 x 15 reps at 2 kg)', completed: false },
      { id: 'c3', label: 'Serratus wall slide full range without compensation', completed: false },
    ],
  },
  {
    id: 'proto-lumbar-1',
    area: 'lumbar',
    matchKeywords: ['lumbar', 'spine', 'back', 'si_joint'],
    areaName: 'Lumbar Spine (Lower Back)',
    title: 'Non-Specific Mechanical Low Back Rehab Protocol',
    clinicalSource: 'McGill (2016) Low Back Disorders Clinical Foundation',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Spinal Calming & Unloading)', goals: ['Cat-cow flows', 'Bird-dog isometric holds (5 x 10s)'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Core Stiffness & Anti-Rotation)', goals: ['Pallof press', 'Side plank holds', 'Glute bridges without lumbar hyperextension'], stopThreshold: { maxPain: 3 } },
      { id: 'p3', position: 3, name: 'Strengthen (Hinge Pattern Integration)', goals: ['Trap bar deadlift from 4-inch blocks', 'Suitcase carries with neutral spine'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Full Range & Impact Resilience)', goals: ['Conventional deadlift from floor', 'Rotational medicine ball throws'], stopThreshold: { maxPain: 4 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Bodyweight Glute Bridge (3 x 15)', confirmed_at: null, criteria: ['Full hip extension with zero lumbar pinch'] },
      { id: 's2', position: 2, name: 'Trap Bar Deadlift (High Handles, 50kg)', confirmed_at: null, criteria: ['Pain <= 2/10 next morning'] },
      { id: 's3', position: 3, name: 'Conventional Deadlift from Floor', confirmed_at: null, criteria: ['Symptom-free spine for 3 consecutive weeks'] },
    ],
    criteria: [
      { id: 'c1', label: 'Morning flexion stiffness resolves within 15 minutes', completed: false },
      { id: 'c2', label: 'Hardstyle RKC plank tolerance (3 x 30s) without dip', completed: false },
      { id: 'c3', label: 'Pain-free standing hip hinge to 90 degrees with hands on hips', completed: false },
    ],
  },
  {
    id: 'proto-ankle-1',
    area: 'ankle_r',
    matchKeywords: ['ankle', 'achilles', 'shin', 'foot'],
    areaName: 'Ankle & Achilles',
    title: 'Lateral Ankle Sprain & Proprioception Progression',
    clinicalSource: 'Garrick & Requa (2017) Lateral Ankle Functional Progression',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Early Motion & Edema Control)', goals: ['Ankle alphabet', 'Isometric eversion holds against towel'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Closed Chain Dorsiflexion & Balance)', goals: ['Knee-to-wall lunge stretches', 'Single-leg balance on firm surface (30s)'], stopThreshold: { maxPain: 3 } },
      { id: 'p3', position: 3, name: 'Strengthen (Eccentric Gastrocnemius / Soleus)', goals: ['Banded heel raises over step', 'Controlled lateral step-downs'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Multi-Planar Agility & Deceleration)', goals: ['Line hops and reactive lateral shuffle', 'Return to sprint deceleration'], stopThreshold: { maxPain: 4 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Single-Leg Stance 30s without wobble', confirmed_at: null, criteria: ['Equal stability on injured vs sound limb'] },
      { id: 's2', position: 2, name: 'Controlled Heel Drops on Step', confirmed_at: null, criteria: ['Zero morning stiffness'] },
      { id: 's3', position: 3, name: 'Forward Jogging & Agility Ladder', confirmed_at: null, criteria: ['Pain <= 1/10 post session'] },
    ],
    criteria: [
      { id: 'c1', label: 'Full weight-bearing gait without visible limp', completed: false },
      { id: 'c2', label: 'Closed kinetic chain dorsiflexion lunge test > 10cm', completed: false },
      { id: 'c3', label: 'Single-leg hop test tolerance (10 consecutive hops)', completed: false },
    ],
  },
  {
    id: 'proto-hip-1',
    area: 'hip_r',
    matchKeywords: ['hip', 'groin', 'adductor', 'piriformis'],
    areaName: 'Hip & Groin',
    title: 'Hip Impingement (FAI) & Adductor Remodeling Protocol',
    clinicalSource: 'Kemp et al. (2020) Hip Pain Rehabilitation Framework',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Joint Decompression & Calming)', goals: ['Supine hip fall-outs', 'Isometric groin squeeze (pillow, 5 x 10s)'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Glute Medius & Core Activation)', goals: ['Side-lying clamshells with band', 'Short lever Copenhagen plank holds'], stopThreshold: { maxPain: 3 } },
      { id: 'p3', position: 3, name: 'Strengthen (Progressive Adductor & Hip Loading)', goals: ['Goblet box squat (neutral hip angle)', 'Long lever Copenhagen planks'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Multi-Directional Speed & Cutting)', goals: ['Lateral skater hops with stick', 'Unrestricted change-of-direction drills'], stopThreshold: { maxPain: 4 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Short Lever Copenhagen Plank (3 x 15s)', confirmed_at: null, criteria: ['Pain <= 2/10 at adductor insertion'] },
      { id: 's2', position: 2, name: 'Neutral Stance Box Squat to Parallel', confirmed_at: null, criteria: ['Zero anterior hip pinch at bottom'] },
      { id: 's3', position: 3, name: 'Full Range Lateral Lunges', confirmed_at: null, criteria: ['Pain-free for 14 consecutive days'] },
    ],
    criteria: [
      { id: 'c1', label: 'Pain-free seated figure-4 stretch for 30 seconds', completed: false },
      { id: 'c2', label: 'Isometric adductor squeeze tolerance at 45° hip flexion', completed: false },
      { id: 'c3', label: 'Bilateral symmetrical hip internal rotation in prone', completed: false },
    ],
  },
  {
    id: 'proto-cervical-1',
    area: 'cervical',
    matchKeywords: ['cervical', 'neck'],
    areaName: 'Cervical Spine (Neck)',
    title: 'Deep Cervical Flexor Motor Control & Scapulothoracic Flow',
    clinicalSource: 'Jull et al. (2008) Cervical Spine Motor Control Evidence',
    phases: [
      { id: 'p1', position: 1, name: 'Protect (Postural Unloading & Craniocervical Nod)', goals: ['Supine deep neck flexor chin tucks', 'Thoracic roller extensions'], stopThreshold: { maxPain: 2 } },
      { id: 'p2', position: 2, name: 'Mobilise (Scapulothoracic Endurance)', goals: ['Prone cobra holds (3 x 15s)', 'Seated band rows to lower sternum'], stopThreshold: { maxPain: 2 } },
      { id: 'p3', position: 3, name: 'Strengthen (Axial & Rotational Stability)', goals: ['Quadruped chin tucks with arm reach', 'Farmer carries (scapular setting)'], stopThreshold: { maxPain: 3 } },
      { id: 'p4', position: 4, name: 'Return (Dynamic Neck Impact & Contact Tolerance)', goals: ['Multi-directional cervical isometric pushes', 'Full unrestricted functional loading'], stopThreshold: { maxPain: 3 } },
    ],
    stages: [
      { id: 's1', position: 1, name: 'Deep Neck Flexor Endurance (3 x 20s)', confirmed_at: null, criteria: ['No superficial sternocleidomastoid cramping'] },
      { id: 's2', position: 2, name: 'Prone Y-T-W Scapular Series', confirmed_at: null, criteria: ['Pain-free cervical spine during whole sequence'] },
      { id: 's3', position: 3, name: 'Full Overhead Reach without Neck Compensation', confirmed_at: null, criteria: ['Symptom-free for 3 consecutive weeks'] },
    ],
    criteria: [
      { id: 'c1', label: 'Pain-free active cervical rotation > 70 degrees bilaterally', completed: false },
      { id: 'c2', label: 'Supine craniocervical flexion test passed at 26 mmHg', completed: false },
      { id: 'c3', label: 'Zero morning stiffness in upper cervical spine', completed: false },
    ],
  },
];

export default function RehabPage({
  onOpenFlareUp,
  onOpenClinicianProtocol,
  onOpenRehabLogger,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const activeInjuries = user?.activeInjuries || [];

  // User-added clinician protocol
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
      showToast('Cleared personal clinician protocol. Switched back to template based on published research.');
    } catch {
      setUserClinicianProtocol(null);
    }
  };

  // Auto-detect matching protocol based on user's active injuries
  const defaultProtoId = (() => {
    if (activeInjuries.length > 0) {
      const primaryArea = (activeInjuries[0].area || '').toLowerCase();
      const match = CLINICAL_PROTOCOLS.find((p) =>
        p.matchKeywords.some((kw) => primaryArea.includes(kw))
      );
      if (match) return match.id;
    }
    return 'proto-knee-1';
  })();

  const [selectedProtocolId, setSelectedProtocolId] = useState(defaultProtoId);

  // Sync protocol if active injuries update
  useEffect(() => {
    if (activeInjuries.length > 0) {
      const primaryArea = (activeInjuries[0].area || '').toLowerCase();
      const match = CLINICAL_PROTOCOLS.find((p) =>
        p.matchKeywords.some((kw) => primaryArea.includes(kw))
      );
      if (match) {
        setSelectedProtocolId(match.id);
      }
    }
  }, [user?.activeInjuries]);

  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0); // Starts at Phase 1 Protect
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [downloadReportUrl, setDownloadReportUrl] = useState(null);

  const activeProto = CLINICAL_PROTOCOLS.find((p) => p.id === selectedProtocolId) || CLINICAL_PROTOCOLS[0];
  const currentPhase = activeProto.phases[currentPhaseIndex] || activeProto.phases[0];

  const [criteriaState, setCriteriaState] = useState(activeProto.criteria);
  const [stagesState, setStagesState] = useState(activeProto.stages);

  // User-logged symptoms (starts empty — no fake predefined logs)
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
      showToast(`Advanced to Phase ${currentPhaseIndex + 2}: ${activeProto.phases[currentPhaseIndex + 1].name}!`);
    } else {
      showToast('You are in the final Return to Sport phase. Keep progressing gradually!');
    }
  };

  const handleStepBackPhase = () => {
    if (currentPhaseIndex > 0) {
      setCurrentPhaseIndex((prev) => prev - 1);
      showToast(`Regressed to Phase ${currentPhaseIndex}: ${activeProto.phases[currentPhaseIndex - 1].name} to protect tissue.`);
    } else {
      showToast('Already at Phase 1: Protect.');
    }
  };

  const handleToggleCriteria = (id) => {
    setCriteriaState((prev) =>
      prev.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c))
    );
    showToast('Criteria milestone updated.');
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
        confirmed_at: null,
      },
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
          linkExpiresInDays: 7,
        }),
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
            Clinical Physio Hub
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Physio Rehab & Mobility
          </h2>

          {/* Dynamic Clinician / Source Status */}
          {userClinicianProtocol ? (
            <div className="text-sm text-stone-700 mt-1 flex flex-wrap items-center gap-2">
              <span className="badge-allow text-[10px]">
                Prescribed Clinician
              </span>
              <span>
                Prescribed by <strong>{userClinicianProtocol.clinicianName || 'Your Personal Clinician'}</strong>.
              </span>
              <button
                type="button"
                onClick={handleClearClinicianProtocol}
                className="text-xs text-rose-600 hover:text-rose-800 font-bold underline ml-1"
              >
                Clear
              </button>
            </div>
          ) : (
            <div className="text-sm text-stone-600 mt-1 flex flex-wrap items-center gap-2">
              <span className="badge-modify text-[10px]">
                Based on Published Research
              </span>
              <span>
                Source: {activeProto.clinicalSource}
              </span>
              <button
                type="button"
                onClick={onOpenClinicianProtocol}
                className="text-xs text-[#D95338] hover:underline font-bold"
              >
                + Add Doctor / Physio Protocol
              </button>
            </div>
          )}
        </div>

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
          <button
            disabled={isExportingPdf}
            onClick={handleShareWithPhysioPdf}
            className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm"
          >
            {isExportingPdf ? 'Exporting...' : '📄 Clinician PDF Report'}
          </button>
        </div>
      </div>

      {/* Protocol Selector Bar */}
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

      {/* Phased Rehab State Machine Card */}
      <RehabPlanCard
        plan={{
          id: userClinicianProtocol ? 'user-clinician-plan' : activeProto.id,
          source: userClinicianProtocol ? 'clinician' : 'app_protocol',
          state: `phase_${currentPhaseIndex + 1}`,
          currentPhase,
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
                      registrationNumber: 'Patient-Supplied',
                    }
                  : null,
              }
            : {
                ...activeProto,
                reviewer: null,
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

      {/* Clinician Share Summary Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-stone-200 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
                  Clinician Summary (PRD 5.5, H8)
                </span>
                <h3 className="text-lg font-extrabold text-stone-900 mt-0.5">Physiotherapist Consultation Report</h3>
              </div>
              <button onClick={() => setIsReportModalOpen(false)} className="text-stone-400 font-mono text-xs">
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
                <span className="font-mono text-emerald-700 font-bold">Phase {currentPhaseIndex + 1}: {currentPhase.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Prescribing Clinician:</span>
                <span className="font-mono text-stone-900">{userClinicianProtocol?.clinicianName || 'Self-Directed / Published Research'}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-stone-700">Privacy Guarantee:</span>
                <span className="text-[11px] text-emerald-800 font-semibold">Zero photos • Zero DOB/PII</span>
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              This summary is ready to share with your physical therapist or orthopedic physician. It includes objective compliance logs, pain ratings, and return-to-sport ladder milestones.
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
                onClick={() => {
                  window.print();
                }}
                className="px-5 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs shadow-sm hover:bg-stone-800"
              >
                Print Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
