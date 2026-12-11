import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useRouter } from '../../router/Router.jsx';

export default function OnboardingWizard() {
  const { completeOnboarding, user } = useAuth();
  const { navigate } = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Step 1: Consents & Age Gate (PLAT-02, PLAT-03)
  const [ageConfirmed, setAgeConfirmed] = useState(true);
  const [consents, setConsents] = useState({
    health_data: true,
    photos: false,
    reminders: true
  });

  // Step 2: Goal, Schedule & Equipment
  const [goal, setGoal] = useState('hypertrophy');
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [minutes, setMinutes] = useState(45);
  const [equipment, setEquipment] = useState(['barbell', 'dumbbell', 'bodyweight']);

  // Step 3: Injury & Red Flags (SAFETY S-20)
  const [hasInjury, setHasInjury] = useState(true);
  const [injuryArea, setInjuryArea] = useState('knee_r');
  const [severity, setSeverity] = useState(5);
  const [clinicianConfirmed, setClinicianConfirmed] = useState(false);
  const [hasRedFlags, setHasRedFlags] = useState(false);
  const [redFlagsAcknowledged, setRedFlagsAcknowledged] = useState(false);

  // Step 4: Generated Plan Draft
  const [generatedPlan, setGeneratedPlan] = useState(null);

  // Load any previously persisted onboarding step data
  useEffect(() => {
    async function loadOnboarding() {
      try {
        const res = await fetch('/api/v1/me/onboarding', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data.completed) {
            completeOnboarding({});
            navigate('/today');
            return;
          }
          if (data.stepData) {
            if (data.stepData['1']) {
              if (data.stepData['1'].ageConfirmed !== undefined)
                setAgeConfirmed(data.stepData['1'].ageConfirmed);
              if (data.stepData['1'].consents) setConsents(data.stepData['1'].consents);
            }
            if (data.stepData['2']) {
              if (data.stepData['2'].goal) setGoal(data.stepData['2'].goal);
              if (data.stepData['2'].equipment) setEquipment(data.stepData['2'].equipment);
              if (data.stepData['2'].minutes) setMinutes(data.stepData['2'].minutes);
              if (data.stepData['2'].daysPerWeek) setDaysPerWeek(data.stepData['2'].daysPerWeek);
            }
          }
        }
      } catch {
        // Fall back to client initial state
      }
    }
    loadOnboarding();
  }, []);

  const toggleEquipment = (eq) => {
    setEquipment((prev) =>
      prev.includes(eq) ? prev.filter((item) => item !== eq) : [...prev, eq]
    );
  };

  const saveStepData = async (stepNumber, payload) => {
    try {
      await fetch(`/api/v1/me/onboarding/${stepNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
    } catch {
      // Step state remains local
    }
  };

  const handleNextFromStep1 = async () => {
    if (!ageConfirmed) return;
    await saveStepData(1, { ageConfirmed, consents });
    setStep(2);
  };

  const handleNextFromStep2 = async () => {
    await saveStepData(2, { goal, daysPerWeek, minutes, equipment });
    setStep(3);
  };

  const handleGeneratePlan = async () => {
    setErrorMsg(null);
    if (hasRedFlags && !redFlagsAcknowledged) {
      setErrorMsg('Please acknowledge the clinical guidance for red flags to proceed.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ageConfirmed,
        consents,
        goal,
        experience: 'intermediate',
        equipment,
        maxSessionsPerWeek: daysPerWeek,
        minutes,
        injury: hasInjury
          ? {
              area: injuryArea,
              severity,
              clinicianConfirmed,
              side: injuryArea.endsWith('_l') ? 'left' : injuryArea.endsWith('_r') ? 'right' : 'na',
              redFlags: hasRedFlags,
              redFlagsAcknowledged
            }
          : undefined
      };

      const res = await fetch('/api/v1/me/onboarding/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to complete intake');
      }

      setGeneratedPlan(data.plan);
      setStep(4);
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred generating your plan');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalConfirm = () => {
    completeOnboarding({
      goal,
      equipment,
      maxSessionsPerWeek: daysPerWeek,
      activeInjuries: hasInjury
        ? [
            {
              id: 'inj-initial',
              area: injuryArea,
              name:
                injuryArea === 'knee_r'
                  ? 'Right Knee'
                  : injuryArea === 'knee_l'
                    ? 'Left Knee'
                    : 'Lower Back',
              severity,
              status: 'recovering',
              clinicianConfirmed,
              onsetDate: new Date().toISOString().slice(0, 10)
            }
          ]
        : []
    });
    navigate('/today');
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-xl bg-white border border-stone-200 rounded-[32px] p-6 sm:p-10 shadow-xl space-y-6">
        {/* Progress header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-100">
          <div>
            <div className="text-xs font-mono font-bold tracking-wider text-[#D95338] uppercase">
              Step {step} of 4
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
              {step === 1 && 'Age Gate & Privacy Consents'}
              {step === 2 && 'Goals, Days & Equipment'}
              {step === 3 && 'Injury & Red Flags'}
              {step === 4 && 'Your Tailored Safe Plan'}
            </h2>
          </div>
          <div className="flex space-x-1.5">
            {[1, 2, 3, 4].map((s) => (
              <span
                key={s}
                className={`w-2.5 h-2.5 rounded-full ${
                  s === step ? 'bg-[#D95338]' : s < step ? 'bg-stone-900' : 'bg-stone-200'
                }`}
              />
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium">
            ⚠️ {errorMsg}
          </div>
        )}

        {/* STEP 1: Age Gate & DPDP Consents */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 text-xs leading-relaxed">
              <span className="font-bold">Age Gate Requirement (PLAT-03):</span> Fitness Hub is
              strictly for adults 18 and older. Your birth date is encrypted at rest using isolated
              keys.
            </div>

            <label className="flex items-start space-x-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50 cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 rounded text-[#D95338] focus:ring-[#D95338]"
              />
              <span className="text-xs font-bold text-stone-900">
                I confirm that I am at least 18 years of age.
              </span>
            </label>

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Individual Consent Choices (PLAT-02)
              </h3>
              <p className="text-xs text-stone-500">
                Toggle specific permissions. You can modify these anytime in Settings:
              </p>

              {[
                {
                  key: 'health_data',
                  title: 'Health & Injury Data',
                  desc: 'Store pain check-ins, injury ratings, and rehab logs (AES-256 encrypted).'
                },
                {
                  key: 'photos',
                  title: 'Private Progress Photos',
                  desc: 'Store weekly progress photos in private cloud storage with signed 10-minute expiring links.'
                },
                {
                  key: 'reminders',
                  title: 'Training Reminders',
                  desc: 'Optional workout and check-in email reminders with quiet hours.'
                }
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start space-x-3 p-3 rounded-xl border border-stone-200 hover:bg-stone-50 cursor-pointer transition"
                >
                  <input
                    type="checkbox"
                    checked={consents[item.key]}
                    onChange={(e) => setConsents({ ...consents, [item.key]: e.target.checked })}
                    className="mt-0.5 rounded text-[#D95338] focus:ring-[#D95338]"
                  />
                  <div>
                    <div className="text-xs font-bold text-stone-900">{item.title}</div>
                    <div className="text-[11px] text-stone-500 leading-normal">{item.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <button
              disabled={!ageConfirmed}
              onClick={handleNextFromStep1}
              className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-sm transition shadow-sm"
            >
              Continue to Training Context →
            </button>
          </div>
        )}

        {/* STEP 2: Goal, Schedule & Equipment */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                Primary Training Focus
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'hypertrophy', label: 'Hypertrophy (Muscle)' },
                  { id: 'strength', label: 'Strength & Power' },
                  { id: 'endurance', label: 'Endurance & Stamina' },
                  { id: 'general_fitness', label: 'General Fitness' }
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id)}
                    className={`py-3 px-3 rounded-xl text-xs font-bold border transition text-center ${
                      goal === g.id
                        ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                  Days Per Week
                </label>
                <div className="flex gap-1.5">
                  {[2, 3, 4, 5, 6].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDaysPerWeek(days)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                        daysPerWeek === days
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {days}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                  Duration (Minutes)
                </label>
                <div className="flex gap-1.5">
                  {[30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                        minutes === m
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                Available Equipment
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: 'barbell', label: 'Olympic Barbell' },
                  { id: 'dumbbell', label: 'Dumbbells' },
                  { id: 'cable', label: 'Cable Machine' },
                  { id: 'machine', label: 'Pin Machines' },
                  { id: 'bodyweight', label: 'Bodyweight' },
                  { id: 'bands', label: 'Resistance Bands' },
                  { id: 'kettlebell', label: 'Kettlebells' }
                ].map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => toggleEquipment(eq.id)}
                    className={`p-2.5 rounded-xl text-xs font-semibold border transition text-left ${
                      equipment.includes(eq.id)
                        ? 'border-[#D95338] bg-orange-50/60 text-[#D95338]'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                    }`}
                  >
                    {equipment.includes(eq.id) ? '✓ ' : '+ '}
                    {eq.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => setStep(1)}
                className="w-1/3 py-3 rounded-full border border-stone-300 text-stone-700 font-semibold text-xs transition"
              >
                Back
              </button>
              <button
                onClick={handleNextFromStep2}
                className="w-2/3 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
              >
                Next: Injury Check →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Injury & Red Flags */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600 leading-relaxed">
              If you have any joint pain or recent injury, the skip engine will automatically swap
              or block aggravating exercises from your plan.
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setHasInjury(true)}
                className={`flex-1 py-3 rounded-xl border text-xs font-bold transition ${
                  hasInjury
                    ? 'border-[#D95338] bg-orange-50/80 text-[#D95338]'
                    : 'border-stone-200 bg-white text-stone-600'
                }`}
              >
                Yes, I have an injury or sore area
              </button>
              <button
                type="button"
                onClick={() => setHasInjury(false)}
                className={`flex-1 py-3 rounded-xl border text-xs font-bold transition ${
                  !hasInjury
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-white text-stone-600'
                }`}
              >
                No active injuries right now
              </button>
            </div>

            {hasInjury && (
              <div className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                    Primary Joint / Area
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'knee_r', label: 'Right Knee' },
                      { id: 'knee_l', label: 'Left Knee' },
                      { id: 'lower_back', label: 'Lower Back' },
                      { id: 'shoulder_r', label: 'Right Shoulder' },
                      { id: 'shoulder_l', label: 'Left Shoulder' },
                      { id: 'hip_r', label: 'Right Hip' }
                    ].map((area) => (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() => setInjuryArea(area.id)}
                        className={`p-2.5 rounded-xl text-xs font-bold border transition ${
                          injuryArea === area.id
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-white text-stone-700'
                        }`}
                      >
                        {area.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      Pain Severity: {severity}/10
                    </label>
                    <span className="text-xs font-mono font-bold text-stone-600">
                      {severity <= 3 ? 'Mild' : severity <= 6 ? 'Moderate' : 'Severe'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={severity}
                    onChange={(e) => setSeverity(Number(e.target.value))}
                    className="w-full accent-[#D95338]"
                  />
                  {severity >= 5 && injuryArea.startsWith('knee') && (
                    <p className="text-[11px] text-[#D95338] font-semibold mt-1">
                      ℹ Severity ≥ 5: Deep-knee flexion and heavy axial loads will be excluded.
                    </p>
                  )}
                </div>

                <label className="flex items-center space-x-2.5 p-3 rounded-xl border border-stone-200 bg-stone-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clinicianConfirmed}
                    onChange={(e) => setClinicianConfirmed(e.target.checked)}
                    className="rounded text-[#D95338] focus:ring-[#D95338]"
                  />
                  <span className="text-xs font-medium text-stone-800">
                    Clinician-confirmed diagnosis (physiotherapist or physician)
                  </span>
                </label>

                {/* Red Flags Check (REHAB-07, SAFETY S-20) */}
                <div className="fh-still p-3.5 rounded-2xl border border-stone-200 bg-white space-y-2">
                  <label className="flex items-start space-x-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRedFlags}
                      onChange={(e) => setHasRedFlags(e.target.checked)}
                      className="mt-0.5 rounded text-amber-600 focus:ring-amber-500"
                    />
                    <div className="text-xs text-stone-800">
                      <span className="font-bold">Red Flag Symptoms:</span> Check if you have sudden
                      severe onset, radiating numbness/tingling, joint locking, or recent traumatic
                      impact.
                    </div>
                  </label>

                  {hasRedFlags && (
                    <div className="fh-still mt-3 p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs space-y-2">
                      <div className="font-bold flex items-center gap-1.5 text-rose-800">
                        <span>🚨</span>
                        <span>Clinical Safety Gate Active & Emergency Guidance</span>
                      </div>
                      <p className="leading-relaxed">
                        Fitness Hub is not a medical provider. Red flags require direct physician
                        evaluation. If you experience severe unexplained chest pain, acute loss of
                        bowel or bladder control, severe radiating numbness, or inability to bear
                        weight after acute trauma, please seek immediate emergency medical care
                        (call emergency services or go to the nearest emergency room). Do not begin
                        loaded training.
                      </p>
                      <label className="flex items-start space-x-2 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={redFlagsAcknowledged}
                          onChange={(e) => setRedFlagsAcknowledged(e.target.checked)}
                          className="mt-0.5 rounded text-rose-600 focus:ring-rose-500"
                        />
                        <span className="font-semibold text-[11px] text-rose-900">
                          I understand and will seek professional medical care before starting
                          loaded training.
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex space-x-3 pt-3">
              <button
                onClick={() => setStep(2)}
                className="w-1/3 py-3.5 rounded-full border border-stone-300 text-stone-700 font-semibold text-xs transition"
              >
                Back
              </button>
              <button
                disabled={loading || (hasRedFlags && !redFlagsAcknowledged)}
                onClick={handleGeneratePlan}
                className="w-2/3 py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm transition shadow-md flex items-center justify-center gap-2"
              >
                {loading ? 'Building Safe Plan...' : 'Generate Safe Plan →'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Generated Plan Review */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs leading-relaxed flex items-center justify-between">
              <div>
                <span className="font-bold">✓ Plan Verified by Clinical Rules Engine</span>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Generated {minutes}m routine adhering strictly to your equipment and injury
                  clearance.
                </p>
              </div>
              <span className="text-xl">🛡️</span>
            </div>

            {hasInjury && severity >= 5 && injuryArea.startsWith('knee') && (
              <div className="p-3.5 rounded-xl bg-orange-50 border border-[#D95338]/30 text-xs text-[#D95338] font-medium flex items-center gap-2">
                <span>⚡</span>
                <span>Deep-knee flexion loads filtered out for protected knee rehabilitation.</span>
              </div>
            )}

            <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50 space-y-3 max-h-64 overflow-y-auto">
              <div className="font-bold text-xs uppercase tracking-wider text-stone-600">
                {generatedPlan?.name || 'Your Starter Routine'}
              </div>

              {generatedPlan?.sections?.map((sec, idx) => (
                <div key={idx} className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-mono font-bold text-stone-400 uppercase">
                    {sec.section} ({sec.items.length} exercises)
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {sec.items.map((it, iIdx) => (
                      <div
                        key={iIdx}
                        className="bg-white p-2.5 rounded-lg border border-stone-200/80 text-xs flex justify-between items-center"
                      >
                        <span className="font-semibold text-stone-800">Exercise #{iIdx + 1}</span>
                        <span className="text-[11px] font-mono text-stone-500">
                          {it.prescription.sets} sets ×{' '}
                          {it.prescription.reps || `${it.prescription.durationSeconds}s`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleFinalConfirm}
              className="w-full py-4 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-extrabold text-sm transition shadow-lg"
            >
              Start Training Today →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
