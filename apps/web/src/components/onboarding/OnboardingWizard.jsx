import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useRouter } from '../../router/Router.jsx';

export default function OnboardingWizard() {
  const { completeOnboarding, user } = useAuth();
  const { navigate } = useRouter();
  const [step, setStep] = useState(1);

  // Step 1: Consents & Age
  const [ageConfirmed, setAgeConfirmed] = useState(true);
  const [consents, setConsents] = useState(
    user?.consents || {
      health_data: true,
      ai_coach: true,
      media_upload: true,
      photos: false,
      reminders: false,
    }
  );

  // Step 2: Environment & Equipment
  const [environment, setEnvironment] = useState('both');
  const [experience, setExperience] = useState('intermediate');
  const [equipment, setEquipment] = useState(['barbell', 'dumbbell', 'bodyweight']);

  // Step 3: Optional Injury
  const [hasInjury, setHasInjury] = useState(true);
  const [injuryArea, setInjuryArea] = useState('knee_r');
  const [severity, setSeverity] = useState(4);
  const [clinicianConfirmed, setClinicianConfirmed] = useState(true);

  const toggleEquipment = (eq) => {
    setEquipment((prev) =>
      prev.includes(eq) ? prev.filter((item) => item !== eq) : [...prev, eq]
    );
  };

  const handleFinish = () => {
    const profile = {
      ageConfirmed,
      consents,
      contextSettings: {
        environment,
        experience,
        equipment,
      },
      activeInjuries: hasInjury
        ? [
            {
              id: 'inj-onboarding-1',
              area: injuryArea,
              name: injuryArea === 'knee_r' ? 'Right Knee' : injuryArea === 'shoulder_l' ? 'Left Shoulder' : 'Lower Back',
              severity,
              status: 'recovering',
              clinicianConfirmed,
              onsetDate: new Date().toISOString().slice(0, 10),
            },
          ]
        : [],
    };

    completeOnboarding(profile);
    navigate('/today');
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-xl bg-white border border-stone-200 rounded-[32px] p-6 sm:p-10 shadow-xl space-y-6">
        {/* Progress header */}
        <div className="flex items-center justify-between pb-4 border-b border-stone-100">
          <div>
            <div className="text-xs font-mono font-bold tracking-wider text-[#D95338] uppercase">
              Step {step} of 3
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
              {step === 1 && 'Age Gate & Individual Consents'}
              {step === 2 && 'Training Context & Gear'}
              {step === 3 && 'Do you have an active injury?'}
            </h2>
          </div>
          <div className="flex space-x-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`w-2.5 h-2.5 rounded-full ${
                  s === step ? 'bg-[#D95338]' : s < step ? 'bg-stone-900' : 'bg-stone-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 text-xs leading-relaxed">
              <span className="font-bold">Age Gate Requirement (PLAT-03):</span> Fitness Hub is strictly for adults 18 and older. Your birth date is encrypted at rest using user-isolated keys.
            </div>

            <label className="flex items-start space-x-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50 cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 rounded text-[#D95338] focus:ring-[#D95338]"
              />
              <span className="text-xs font-medium text-stone-800">
                I confirm that I am at least 18 years old.
              </span>
            </label>

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Individual Consent Choices (PLAT-02)
              </h3>
              <p className="text-xs text-stone-500">
                Never bundled into a single checkbox. Toggle individual permissions below:
              </p>

              {[
                {
                  key: 'health_data',
                  title: 'Health & Injury Data',
                  desc: 'Allow storing injury logs, pain check-ins, and mobility records (AES-256 encrypted).',
                },
                {
                  key: 'ai_coach',
                  title: 'AI Coach Assistance',
                  desc: 'Allow the AI Coach to read your active workout and injury rules to provide workout proposals.',
                },
                {
                  key: 'photos',
                  title: 'Private Progress Photos',
                  desc: 'Optional weekly photo check-ins. Stored in private S3 bucket with signed 10-minute expiring links.',
                },
                {
                  key: 'reminders',
                  title: 'Training Reminders',
                  desc: 'Optional gentle email reminders with configurable quiet hours.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start space-x-3 p-3 rounded-xl border border-stone-200 hover:bg-stone-50 cursor-pointer transition"
                >
                  <input
                    type="checkbox"
                    checked={consents[item.key]}
                    onChange={(e) =>
                      setConsents({ ...consents, [item.key]: e.target.checked })
                    }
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
              onClick={() => setStep(2)}
              className="w-full py-3.5 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-sm transition shadow-sm"
            >
              Continue to Training Context →
            </button>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                Where do you train?
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'gym', label: 'Commercial Gym' },
                  { id: 'home', label: 'Home Gym' },
                  { id: 'both', label: 'Both / Flexible' },
                ].map((env) => (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setEnvironment(env.id)}
                    className={`py-3 px-3 rounded-xl text-xs font-bold border transition ${
                      environment === env.id
                        ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {env.label}
                  </button>
                ))}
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
                  { id: 'bodyweight', label: 'Bodyweight / Pull-up bar' },
                  { id: 'bands', label: 'Resistance Bands' },
                  { id: 'kettlebell', label: 'Kettlebells' },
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
                onClick={() => setStep(3)}
                className="w-2/3 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm transition shadow-sm"
              >
                Next: Injury Setup →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600 leading-relaxed">
              If you have any joint pain or recent injury, the skip engine will automatically swap or block aggravating exercises from every workout plan.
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
                Yes, I have a sore spot / injury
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
                    Primary Sore Area
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'knee_r', label: 'Right Knee' },
                      { id: 'shoulder_l', label: 'Left Shoulder' },
                      { id: 'lower_back', label: 'Lower Back' },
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
                      Severity: {severity}/10
                    </label>
                    <span className="text-xs font-mono text-stone-400">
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
                onClick={handleFinish}
                className="w-2/3 py-3.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-extrabold text-sm transition shadow-md"
              >
                Complete Setup & Go to Today →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
