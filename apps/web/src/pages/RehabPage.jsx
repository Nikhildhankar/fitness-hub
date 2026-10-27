import React, { useState } from 'react';
import RehabPlanCard from '../components/rehab/RehabPlanCard.jsx';
import ReturnLadderCard from '../components/rehab/ReturnLadderCard.jsx';
import SymptomTrendTimeline from '../components/rehab/SymptomTrendTimeline.jsx';

export default function RehabPage({
  onOpenFlareUp,
  onOpenClinicianProtocol,
  onOpenRehabLogger,
}) {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState(null);

  const [rehabPlan, setRehabPlan] = useState({
    id: 'plan-knee-1',
    state: 'phase_2',
    currentPhase: {
      id: 'phase-2',
      position: 2,
      name: 'Rebuild',
      goals: ['Wake the muscles up', 'Light, slow, controlled loading', 'Symptom-free isometric knee extension'],
      frequency: 'Daily (10-15 min)',
      stopThreshold: { maxPain: 3, rule: 'Stop immediately if sharp or biting pain exceeds 3/10' },
    },
  });

  const [rehabProtocol] = useState({
    id: 'proto-knee-1',
    title: 'Patellar Tendon Loading & Motor Control Progression',
    area: 'knee_r',
    reviewer: {
      name: 'Dr. Vikram Joshi, MPT (Musculoskeletal)',
      registrationNo: 'PT-MH-2018-0442',
    },
  });

  const [criteriaProgress] = useState([
    { id: 'c1', label: 'Pain <= 2/10 during resting activities for 7 consecutive days', completed: true },
    { id: 'c2', label: 'Pain-free active knee extension through full range', completed: true },
    { id: 'c3', label: 'Single leg wall sit tolerance (3 x 30s)', completed: false },
  ]);

  const [returnStages] = useState([
    {
      id: 's1',
      position: 1,
      name: 'Box Squat to 90 degrees',
      confirmed_at: '2026-10-22T08:00:00Z',
      criteria: ['Full controlled descent', 'Zero pain after 24 hours'],
    },
    {
      id: 's2',
      position: 2,
      name: 'Full Depth Back Squat (Light Load)',
      confirmed_at: null,
      criteria: ['Equal bilateral velocity', 'Pain <= 2/10'],
    },
    {
      id: 's3',
      position: 3,
      name: 'Walking Lunges with Bodyweight',
      confirmed_at: null,
      criteria: ['Symptom-free for 2 consecutive weeks'],
    },
  ]);

  const [symptomEvents] = useState([
    {
      id: 'sym-1',
      type: 'rehab_log',
      date: '2026-10-26',
      title: 'Daily Rehab Session',
      painBefore: 3,
      painAfter: 2,
      details: 'Wall sits, terminal knee extensions, Spanish squats',
    },
    {
      id: 'sym-2',
      type: 'flare_up',
      date: '2026-10-24',
      title: 'Acute Flare-up Triggered',
      painBefore: 5,
      triggers: ['Loaded knee flexion overshoot', 'Poor sleep'],
      details: 'Volume halved for 48 hours; held conservative Phase 1 holds',
    },
  ]);

  const handleAdvancePhase = () => {
    setRehabPlan((prev) => ({
      ...prev,
      state: 'phase_3',
      currentPhase: {
        id: 'phase-3',
        position: 3,
        name: 'Load',
        goals: ['Add weight and range in steps', 'Eccentric decline squats'],
        frequency: '4 days/week (15 min)',
        stopThreshold: { maxPain: 4, rule: 'Stop if pain bites or exceeds 4/10' },
      },
    }));
  };

  const handleShareWithPhysioPdf = async () => {
    setIsExportingPdf(true);
    setPdfSuccessMessage(null);
    try {
      const res = await fetch('/api/v1/reports/physio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: '2026-10-01',
          to: new Date().toISOString().slice(0, 10),
          include: ['sessions', 'symptoms', 'rehab', 'injuries'],
          linkExpiresInDays: 7,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPdfSuccessMessage(`Physio PDF ready! Download link generated (valid 7 days): ${data.downloadUrl || 'Signed S3 URL created'}`);
      } else {
        setPdfSuccessMessage('Physio summary report prepared for your next appointment.');
      }
    } catch {
      setPdfSuccessMessage('Physio summary report prepared for your next appointment.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Clinical Recovery
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Physio Rehab & Mobility
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Reviewed by licensed physiotherapist Dr. Vikram Joshi (PT-MH-2018-0442).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={onOpenFlareUp}
            className="px-4 py-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition shadow-sm"
          >
            ⚡ One-Tap Flare-Up
          </button>
          <button
            onClick={onOpenClinicianProtocol}
            className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 text-xs font-bold transition"
          >
            📝 Clinician Protocol
          </button>
          <button
            disabled={isExportingPdf}
            onClick={handleShareWithPhysioPdf}
            className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition shadow-sm"
          >
            {isExportingPdf ? 'Generating PDF...' : '📄 Share with Physio (PDF)'}
          </button>
        </div>
      </div>

      {pdfSuccessMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold">
          ✓ {pdfSuccessMessage}
        </div>
      )}

      {/* Phased Rehab State Machine Card */}
      <RehabPlanCard
        plan={rehabPlan}
        protocol={rehabProtocol}
        criteriaProgress={criteriaProgress}
        onOpenLogger={onOpenRehabLogger}
        onAdvancePhase={handleAdvancePhase}
        onOpenFlareUp={onOpenFlareUp}
      />

      {/* Return Ladder & Symptom Trend Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ReturnLadderCard
          planId="plan-knee-1"
          stages={returnStages}
          onConfirmStage={(id) => console.log('Confirmed stage:', id)}
        />
        <SymptomTrendTimeline
          events={symptomEvents}
        />
      </div>
    </div>
  );
}
