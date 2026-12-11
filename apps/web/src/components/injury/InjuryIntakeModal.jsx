import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export const ANATOMICAL_REGIONS = [
  // Spine & Trunk (Central, side: 'na' per Audit Item 8)
  { id: 'neck', name: 'Neck / Cervical Spine', category: 'Spine & Trunk', defaultSide: 'na' },
  {
    id: 'upper_back',
    name: 'Upper Back / Thoracic Spine',
    category: 'Spine & Trunk',
    defaultSide: 'na'
  },
  {
    id: 'lower_back',
    name: 'Lower Back / Lumbar Spine',
    category: 'Spine & Trunk',
    defaultSide: 'na'
  },
  { id: 'chest', name: 'Chest / Pectorals', category: 'Spine & Trunk', defaultSide: 'na' },
  { id: 'core', name: 'Core & Abdominals', category: 'Spine & Trunk', defaultSide: 'na' },

  // Upper Extremity (Bilateral)
  {
    id: 'shoulder_r',
    name: 'Right Shoulder (Rotator Cuff)',
    category: 'Upper Extremity',
    defaultSide: 'right'
  },
  {
    id: 'shoulder_l',
    name: 'Left Shoulder (Rotator Cuff)',
    category: 'Upper Extremity',
    defaultSide: 'left'
  },
  { id: 'elbow_r', name: 'Right Elbow', category: 'Upper Extremity', defaultSide: 'right' },
  { id: 'elbow_l', name: 'Left Elbow', category: 'Upper Extremity', defaultSide: 'left' },
  {
    id: 'wrist_hand_r',
    name: 'Right Wrist & Hand',
    category: 'Upper Extremity',
    defaultSide: 'right'
  },
  {
    id: 'wrist_hand_l',
    name: 'Left Wrist & Hand',
    category: 'Upper Extremity',
    defaultSide: 'left'
  },

  // Lower Extremity (Bilateral)
  { id: 'hip_r', name: 'Right Hip & Groin', category: 'Lower Extremity', defaultSide: 'right' },
  { id: 'hip_l', name: 'Left Hip & Groin', category: 'Lower Extremity', defaultSide: 'left' },
  {
    id: 'knee_r',
    name: 'Right Knee (Patellar / Meniscus)',
    category: 'Lower Extremity',
    defaultSide: 'right'
  },
  {
    id: 'knee_l',
    name: 'Left Knee (Patellar / Meniscus)',
    category: 'Lower Extremity',
    defaultSide: 'left'
  },
  {
    id: 'ankle_foot_r',
    name: 'Right Ankle & Foot (Achilles)',
    category: 'Lower Extremity',
    defaultSide: 'right'
  },
  {
    id: 'ankle_foot_l',
    name: 'Left Ankle & Foot (Achilles)',
    category: 'Lower Extremity',
    defaultSide: 'left'
  }
];

const MECHANISMS = [
  { id: 'overuse', label: 'Gradual Overuse / Volume Spike' },
  { id: 'acute_strain', label: 'Acute Strain during Exercise / Lift' },
  { id: 'trauma', label: 'Impact / Sudden Fall / Trauma' },
  { id: 'post_op', label: 'Post-Surgical / Clinician Rehab Phase' },
  { id: 'unknown', label: 'Gradual / Unknown Onset' }
];

export default function InjuryIntakeModal({ isOpen, onClose, onInjurySaved }) {
  const { user, updateInjuries } = useAuth();
  const { showToast } = useToast();

  const [selectedArea, setSelectedArea] = useState('shoulder_r');
  const [side, setSide] = useState('right');
  const [onsetDate, setOnsetDate] = useState(new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = useState(4);
  const [mechanism, setMechanism] = useState('overuse');
  const [causeDetails, setCauseDetails] = useState('');
  const [clinicianConfirmed, setClinicianConfirmed] = useState(false);
  const [diagnosis, setDiagnosis] = useState('');

  // Comprehensive Red Flags (PRD 5.1 & SAFETY_RULES.md)
  const [hasNumbness, setHasNumbness] = useState(false);
  const [hasIncontinence, setHasIncontinence] = useState(false);
  const [hasDeformity, setHasDeformity] = useState(false);
  const [cannotBearWeight, setCannotBearWeight] = useState(false);
  const [hasNightPainOrFever, setHasNightPainOrFever] = useState(false);
  const [hasHeadDizziness, setHasHeadDizziness] = useState(false);

  const hasRedFlags =
    hasNumbness ||
    hasIncontinence ||
    hasDeformity ||
    cannotBearWeight ||
    hasNightPainOrFever ||
    hasHeadDizziness;

  if (!isOpen) return null;

  const handleSelectArea = (areaId) => {
    setSelectedArea(areaId);
    const reg = ANATOMICAL_REGIONS.find((r) => r.id === areaId);
    if (reg && reg.defaultSide) {
      setSide(reg.defaultSide);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (hasRedFlags) {
      showToast(
        'Red flags detected. Auto-rehab disabled. Please see a medical professional.',
        'error',
        6000
      );
      return;
    }

    const matchedRegion = ANATOMICAL_REGIONS.find((r) => r.id === selectedArea);
    const resolvedSide = matchedRegion?.defaultSide || side || 'na';
    const newInjury = {
      id: `inj-${selectedArea}-${Date.now()}`,
      area: selectedArea,
      name: matchedRegion?.name || selectedArea,
      side: resolvedSide,
      severity: Number(severity),
      status: 'active',
      clinicianConfirmed,
      onsetDate,
      cause: causeDetails.trim() || `Mechanism: ${mechanism}`,
      diagnosis: clinicianConfirmed ? diagnosis.trim() : null,
      createdAt: new Date().toISOString()
    };

    // 1. Update AuthContext state
    const currentList = user?.activeInjuries || [];
    const updatedList = [newInjury, ...currentList.filter((i) => i.area !== selectedArea)];
    updateInjuries(updatedList);

    // 2. Persist to API conforming to OpenAPI /injuries schema
    try {
      await fetch('/api/v1/injuries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          area: newInjury.area,
          side: newInjury.side,
          onsetOn: newInjury.onsetDate,
          cause: newInjury.cause,
          severity: newInjury.severity,
          clinicianConfirmed: newInjury.clinicianConfirmed,
          diagnosis: newInjury.diagnosis,
          status: 'active'
        })
      });
    } catch {
      // Local fallback in state
    }

    if (onInjurySaved) onInjurySaved(newInjury);
    showToast(
      `Logged sore spot: "${newInjury.name}". Injury-aware rules applied across all workouts!`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white border border-stone-200 rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#D95338] uppercase">
              Clinical Intake Form
            </span>
            <h3 className="text-xl font-extrabold text-stone-900 mt-1">Log Sore Spot / Injury</h3>
          </div>

          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 text-sm font-mono p-1"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {/* Anatomical Region Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">Anatomical Body Region *</label>
            <select
              value={selectedArea}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedArea(val);
                if (val.endsWith('_r')) setSide('right');
                else if (val.endsWith('_l')) setSide('left');
                else setSide('na');
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
            >
              {ANATOMICAL_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.category}: {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Slider (0 to 10) */}
          <div className="space-y-2 p-4 rounded-2xl bg-stone-50 border border-stone-200">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-stone-900">
                Current Pain Severity (0–10 NRS)
              </label>
              <span
                className={`text-sm font-mono font-extrabold px-3 py-0.5 rounded-full ${
                  severity <= 3
                    ? 'bg-emerald-100 text-emerald-900'
                    : severity <= 6
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-rose-100 text-rose-900'
                }`}
              >
                {severity} / 10
              </span>
            </div>

            <input
              type="range"
              min="0"
              max="10"
              value={severity}
              onChange={(e) => setSeverity(parseInt(e.target.value, 10))}
              className="w-full accent-[#D95338] cursor-pointer"
            />

            <div className="flex justify-between text-[10px] text-stone-400 font-mono">
              <span>0 (None)</span>
              <span>3 (Mild)</span>
              <span>6 (Sharp / Modifies lift)</span>
              <span>10 (Severe)</span>
            </div>
          </div>

          {/* Onset Date & Mechanism */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700">Onset Date</label>
              <input
                type="date"
                required
                value={onsetDate}
                onChange={(e) => setOnsetDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700">Reported Mechanism</label>
              <select
                value={mechanism}
                onChange={(e) => setMechanism(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              >
                {MECHANISMS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Trigger Details */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">What movements aggravate it?</label>
            <input
              type="text"
              value={causeDetails}
              onChange={(e) => setCauseDetails(e.target.value)}
              placeholder="e.g. Deep squats, walking down stairs, overhead pressing..."
              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none"
            />
          </div>

          {/* Clinician Diagnosis */}
          <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-stone-900 block">Clinician Confirmed?</span>
                <span className="text-[11px] text-stone-500">
                  Evaluated by a doctor or physiotherapist
                </span>
              </div>
              <button
                type="button"
                onClick={() => setClinicianConfirmed(!clinicianConfirmed)}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                  clinicianConfirmed ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-600'
                }`}
              >
                {clinicianConfirmed ? '✓ Confirmed' : 'Self-Reported'}
              </button>
            </div>

            {clinicianConfirmed && (
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Diagnosis name (e.g. Patellar tendinopathy, Rotator cuff tendinitis)"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs focus:ring-2 focus:ring-stone-900 focus:outline-none bg-white"
              />
            )}
          </div>

          {/* Red-Flag Safety Triage (PRD 5.1) */}
          <div className="fh-still p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2.5">
            <div className="flex items-center space-x-2">
              <span className="text-base">🚨</span>
              <h4 className="text-xs font-extrabold text-rose-950 uppercase tracking-wider">
                Red-Flag Clinical Triaging
              </h4>
            </div>
            <p className="text-[11px] text-rose-900/80 leading-relaxed">
              Check any that apply. If present, automated exercises are locked out for your safety:
            </p>

            <div className="space-y-2 text-xs text-rose-950 font-medium pt-1">
              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasNumbness}
                  onChange={(e) => setHasNumbness(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>Numbness, tingling or loss of sensation in limbs</span>
              </label>

              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasIncontinence}
                  onChange={(e) => setHasIncontinence(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>Sudden loss of bowel or bladder control</span>
              </label>

              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasDeformity}
                  onChange={(e) => setHasDeformity(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>Visible bone/joint deformity or locked joint</span>
              </label>

              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cannotBearWeight}
                  onChange={(e) => setCannotBearWeight(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>Inability to bear any weight or walk 4 steps (Ottawa Rule)</span>
              </label>

              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasNightPainOrFever}
                  onChange={(e) => setHasNightPainOrFever(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>
                  Severe unexplained night pain waking from sleep, fever, or hot red joint
                </span>
              </label>

              <label className="flex items-center space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasHeadDizziness}
                  onChange={(e) => setHasHeadDizziness(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>
                  Severe dizziness, vision changes, fainting, or drop attacks with neck motion
                </span>
              </label>
            </div>

            {hasRedFlags && (
              <div className="p-3.5 mt-2 rounded-2xl bg-rose-700 text-white font-medium text-xs space-y-1.5 shadow-md">
                <div className="font-extrabold flex items-center gap-1.5 text-sm">
                  <span>🛑</span>
                  <span>Safety Stop: Immediate Medical Evaluation Required</span>
                </div>
                <p className="text-[11px] leading-relaxed opacity-95">
                  Your reported symptoms include clinical red-flag criteria. Automated training and
                  self-rehab are strictly locked out to protect you from structural damage.
                </p>
                <div className="pt-1 text-[11px] font-mono border-t border-rose-600/80">
                  Emergency Medical Contacts: Call <strong>112</strong> (National Emergency) or
                  visit the nearest Orthopedic Trauma Unit.
                </div>
              </div>
            )}
          </div>

          {/* Submit Footer */}
          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={hasRedFlags}
              className="px-6 py-2.5 rounded-xl bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-40 text-white font-bold text-xs shadow-md transition"
            >
              Save Sore Spot & Apply Rules →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
