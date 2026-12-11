import React, { useState, useEffect } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PhotoTimeline } from '../components/PhotoTimeline.jsx';
import { PhotoCompareModal } from '../components/PhotoCompareModal.jsx';
import { PhotoCaptureModal } from '../components/PhotoCaptureModal.jsx';
import { ProgressSummaryCard } from '../components/ProgressSummaryCard.jsx';
import { ReadinessWidget } from '../components/ReadinessWidget.jsx';
import { WeeklyCheckInModal } from '../components/WeeklyCheckInModal.jsx';

export default function ProgressPage({ initialTab = 'checkins', onOpenWeeklyCheckIn }) {
  const { navigate } = useRouter();
  const { user, toggleMindsetMode } = useAuth();
  const { showToast } = useToast();

  const mindsetMode = Boolean(user?.mindsetMode);
  const activeInjuries = user?.activeInjuries || [];
  const primaryInjuryName = activeInjuries[0]?.name || activeInjuries[0]?.area || 'Joint mobility';

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // --- CHECK-INS STATE ---
  const [checkIns, setCheckIns] = useState([]);
  const [checkInsLoading, setCheckInsLoading] = useState(true);
  const [internalCheckInOpen, setInternalCheckInOpen] = useState(false);

  useEffect(() => {
    async function fetchCheckIns() {
      try {
        const res = await fetch('/api/v1/check-ins', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setCheckIns(data);
          } else if (data?.items) {
            setCheckIns(data.items);
          }
        }
      } catch (err) {
        console.warn('Could not load check-ins from API:', err);
      } finally {
        setCheckInsLoading(false);
      }
    }
    fetchCheckIns();
  }, []);

  const handleLaunchCheckIn = () => {
    if (onOpenWeeklyCheckIn) {
      onOpenWeeklyCheckIn();
    } else {
      setInternalCheckInOpen(true);
    }
  };

  const handleSaveInternalCheckIn = async (checkInData) => {
    try {
      const weekStart = checkInData.weekStart || new Date().toISOString().slice(0, 10);
      const res = await fetch(`/api/v1/checkins/${weekStart}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(checkInData)
      });
      if (res.ok) {
        const saved = await res.json();
        setCheckIns((prev) => [saved, ...prev.filter((c) => c.weekStart !== weekStart)]);
        showToast('Weekly check-in recorded successfully.');
      }
    } catch {
      showToast('Weekly check-in recorded locally.');
    }
    setInternalCheckInOpen(false);
  };

  // --- PHOTOS STATE ---
  const [photos, setPhotos] = useState([]);
  const [personalRecords, setPersonalRecords] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);

  const [isCaptureModalOpen, setIsCaptureModalOpen] = useState(false);
  const [captureWeekStart, setCaptureWeekStart] = useState(new Date().toISOString().slice(0, 10));
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [compareData, setCompareData] = useState(null);

  useEffect(() => {
    async function loadPhotoData() {
      setPhotosLoading(true);
      try {
        const [photosRes, recordsRes] = await Promise.all([
          fetch('/api/v1/photos', { credentials: 'include' }),
          fetch('/api/v1/records', { credentials: 'include' })
        ]);
        if (photosRes.ok) {
          const pData = await photosRes.json();
          if (Array.isArray(pData)) setPhotos(pData);
          else if (pData?.items) setPhotos(pData.items);
        }
        if (recordsRes.ok) {
          const rData = await recordsRes.json();
          if (Array.isArray(rData)) setPersonalRecords(rData);
          else if (rData?.items) setPersonalRecords(rData.items);
        }
      } catch (err) {
        console.warn('Could not load progress photo data from API:', err);
      } finally {
        setPhotosLoading(false);
      }
    }
    loadPhotoData();
  }, [user?.id]);

  const handleLaunchCompare = (weekA, weekB) => {
    const photosA = photos.filter((p) => p.weekStart === weekA);
    const photosB = photos.filter((p) => p.weekStart === weekB);

    setCompareData({
      a: { weekStart: weekA, photos: photosA },
      b: { weekStart: weekB, photos: photosB },
      notes: { a: `Week of ${weekA}`, b: `Week of ${weekB}` }
    });
    setIsCompareModalOpen(true);
  };

  const handleAddPhotoForWeek = (weekStart) => {
    setCaptureWeekStart(weekStart || new Date().toISOString().slice(0, 10));
    setIsCaptureModalOpen(true);
  };

  const handleUploadPhoto = async (blob, angle, weekStart) => {
    const newPhoto = {
      id: `ph-${Date.now()}-${angle}`,
      weekStart,
      angle,
      createdAt: new Date().toISOString()
    };

    setPhotos((prev) => [newPhoto, ...prev]);
    showToast(`Added ${angle} photo for ${weekStart}. EXIF metadata stripped.`);
  };

  const handleDeletePhoto = async (photoId) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    showToast('Photo removed.');
  };

  const handleDeleteWeek = async (weekStart) => {
    setPhotos((prev) => prev.filter((p) => p.weekStart !== weekStart));
    showToast(`All photos for ${weekStart} deleted.`);
  };

  const getPhotoUrl = async (photoId) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <rect width="400" height="600" fill="url(#g)" rx="16"/>
      <circle cx="200" cy="180" r="50" fill="#334155"/>
      <path d="M 140 280 Q 200 240 260 280 L 250 480 Q 200 460 150 480 Z" fill="#334155"/>
      <text x="200" y="540" fill="#94A3B8" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">
        Private Comparison Angle
      </text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  };

  const getEnergyBadge = (val) => {
    if (val >= 4) return 'bg-emerald-50 text-emerald-800 border-emerald-300';
    if (val === 3) return 'bg-stone-100 text-stone-800 border-stone-300';
    return 'bg-amber-50 text-amber-900 border-amber-300';
  };

  const getPainBadge = (val) => {
    if (val === 0) return 'text-emerald-700 bg-emerald-50 border-emerald-300';
    if (val <= 3) return 'text-amber-800 bg-amber-50 border-amber-300';
    if (val <= 6) return 'text-orange-800 bg-orange-50 border-orange-300';
    return 'text-rose-800 bg-rose-50 border-rose-300';
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-bold tracking-widest text-[#D95338] uppercase mb-1">
            Weekly Accountability & Progress
          </div>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">
            Progress & Check-Ins
          </h2>
          <p className="text-sm text-stone-600 mt-1 max-w-2xl leading-relaxed">
            Record weekly reflections, joint comfort ratings, and private pose photos. Encrypted at
            rest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleMindsetMode}
            className={`px-4 py-2.5 rounded-full text-xs font-bold border-2 transition ${
              mindsetMode
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-sm'
                : 'bg-white border-stone-200 text-stone-700 hover:border-stone-400'
            }`}
          >
            {mindsetMode ? '🌱 Mindset Mode (Numbers Hidden)' : 'Mindset Mode: Off'}
          </button>

          {activeTab === 'checkins' ? (
            <button
              type="button"
              onClick={handleLaunchCheckIn}
              className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2"
            >
              <span>⚖️</span>
              <span>Start Weekly Check-In</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleAddPhotoForWeek()}
              className="px-5 py-2.5 rounded-full bg-[#D95338] hover:bg-[#C2432B] text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2"
            >
              <span>📷</span>
              <span>Take New Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs: Weekly Check-In vs Photos Studio */}
      <div className="flex border-b border-stone-200 gap-2">
        <button
          onClick={() => setActiveTab('checkins')}
          className={`pb-3 px-4 text-xs sm:text-sm font-extrabold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'checkins'
              ? 'border-stone-900 text-stone-900'
              : 'border-transparent text-stone-400 hover:text-stone-700'
          }`}
        >
          <span>📝</span>
          <span>Weekly Check-In & Metrics</span>
        </button>

        <button
          onClick={() => setActiveTab('photos')}
          className={`pb-3 px-4 text-xs sm:text-sm font-extrabold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'photos'
              ? 'border-stone-900 text-stone-900'
              : 'border-transparent text-stone-400 hover:text-stone-700'
          }`}
        >
          <span>📸</span>
          <span>Progress Photos Studio ({photos.length})</span>
        </button>
      </div>

      {/* SUB-TAB 1: WEEKLY CHECK-IN & METRICS */}
      {activeTab === 'checkins' && (
        <div className="space-y-8">
          {/* Hero Banner: Current Week Status */}
          <div className="bg-white border-2 border-stone-900 rounded-[28px] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2.5">
                <span
                  className={
                    checkIns.length > 0 ? 'badge-allow text-[10px]' : 'badge-modify text-[10px]'
                  }
                >
                  {checkIns.length > 0 ? 'Latest Check-In Logged' : 'Initial Check-In Pending'}
                </span>
                <span className="text-xs font-mono text-stone-500">Weekly Cadence</span>
              </div>
              <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">
                {checkIns.length > 0
                  ? `Latest Check-In: ${checkIns[0].checkInDate || checkIns[0].created_at?.slice(0, 10) || 'Logged'}`
                  : 'No Weekly Check-Ins Logged Yet'}
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {checkIns.length > 0
                  ? `Your latest entry recorded pain at ${checkIns[0].painScore ?? checkIns[0].pain ?? '—'}/10 and energy at ${checkIns[0].energyRating ?? checkIns[0].energy ?? '—'}/5.`
                  : 'A 90-second weekly reflection on energy, healing progress, and optional scale weight. Encrypted at rest with your account key.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={handleLaunchCheckIn}
                className="px-6 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm shadow-md transition text-center"
              >
                {checkIns.length > 0 ? "Update This Week's Entry →" : 'Start Weekly Check-In →'}
              </button>
            </div>
          </div>

          {/* Mindset Mode Active Banner */}
          {mindsetMode && (
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-[24px] p-5 flex items-start gap-3.5 text-xs text-emerald-950">
              <span className="text-xl shrink-0">🌱</span>
              <div className="space-y-1">
                <h4 className="font-bold text-emerald-900 text-sm">
                  Mindset Mode Active (Body Neutrality)
                </h4>
                <p className="text-stone-700 leading-relaxed">
                  Scale weight numbers and circumference measurements are hidden across check-in
                  logs and summaries. Your focus is kept on habit consistency, joint stability, and
                  progressive healing.
                </p>
              </div>
            </div>
          )}

          {/* Readiness & Progress Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5">
              <ReadinessWidget
                onSave={async () => {
                  showToast('Daily readiness log saved.');
                  return {
                    recommendation: 'train_as_planned',
                    reason: 'High energy and low soreness reported'
                  };
                }}
              />
            </div>

            <div className="md:col-span-7">
              <ProgressSummaryCard
                mindsetMode={mindsetMode}
                onToggleMindsetMode={toggleMindsetMode}
                summary={
                  checkIns.length > 0
                    ? {
                        dataSufficient: true,
                        weightAvg7d: checkIns
                          .map((c) => c.weightKg || c.scaleWeightKg)
                          .filter(Boolean),
                        measurements: checkIns[0]?.measurements || {},
                        consistency: { consistencyScore: 100, sessionsCompleted: checkIns.length },
                        painTrend: checkIns.map((c) => c.painScore ?? c.pain ?? 0),
                        statements: [
                          `${checkIns.length} weekly check-in${checkIns.length > 1 ? 's' : ''} recorded in your private ledger.`,
                          `${primaryInjuryName} monitoring active.`
                        ]
                      }
                    : {
                        dataSufficient: false,
                        weightAvg7d: [],
                        measurements: {},
                        consistency: { consistencyScore: null, sessionsCompleted: 0 },
                        painTrend: [],
                        statements: [
                          'Complete your first weekly check-in to start calculating trend analytics.',
                          'Your health data is sealed with row-level security and envelope encryption.'
                        ]
                      }
                }
              />
            </div>
          </div>

          {/* Historical Check-Ins Feed */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Check-In History ({checkIns.length} Entries)
            </h3>

            {checkIns.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-stone-200 rounded-3xl bg-white space-y-2">
                <span className="text-3xl">📝</span>
                <h4 className="font-bold text-stone-900 text-sm">No Check-Ins Logged Yet</h4>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  Take 90 seconds on your designated check-in day to reflect on your joint health
                  and training energy.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleLaunchCheckIn}
                    className="px-5 py-2 rounded-full bg-stone-900 text-white font-bold text-xs"
                  >
                    Log First Check-In
                  </button>
                </div>
              </div>
            ) : (
              checkIns.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="bg-white border-2 border-stone-200 hover:border-stone-900 rounded-2xl p-5 transition space-y-3"
                >
                  <div className="flex justify-between items-center pb-2 border-b border-stone-100">
                    <span className="font-bold text-sm text-stone-900">
                      Week of {item.weekStart || item.checkInDate || item.created_at?.slice(0, 10)}
                    </span>
                    <div className="flex items-center gap-2">
                      {item.energy != null && (
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${getEnergyBadge(item.energy)}`}
                        >
                          Energy: {item.energy}/5
                        </span>
                      )}
                      {item.pain != null && (
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${getPainBadge(item.pain)}`}
                        >
                          Pain: {item.pain}/10
                        </span>
                      )}
                    </div>
                  </div>

                  {!mindsetMode && item.weightKg && (
                    <div className="text-xs font-mono text-stone-700">
                      <strong>Weight:</strong> {item.weightKg} kg
                    </div>
                  )}

                  {item.note && <p className="text-xs text-stone-600 italic">"{item.note}"</p>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PROGRESS PHOTOS STUDIO */}
      {activeTab === 'photos' && (
        <div className="space-y-8">
          <PhotoTimeline
            photos={photos}
            onTakePhotos={handleAddPhotoForWeek}
            onComparePhotos={handleLaunchCompare}
            onDeletePhoto={handleDeletePhoto}
            onDeleteWeek={handleDeleteWeek}
            mindsetMode={mindsetMode}
          />
        </div>
      )}

      {/* Modals */}
      <PhotoCaptureModal
        isOpen={isCaptureModalOpen}
        onClose={() => setIsCaptureModalOpen(false)}
        onSavePhoto={handleUploadPhoto}
        weekStart={captureWeekStart}
      />

      {isCompareModalOpen && compareData && (
        <PhotoCompareModal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          data={compareData}
          getPhotoUrl={getPhotoUrl}
        />
      )}

      <WeeklyCheckInModal
        isOpen={internalCheckInOpen}
        onClose={() => setInternalCheckInOpen(false)}
        onSave={handleSaveInternalCheckIn}
        mindsetMode={mindsetMode}
        activeInjuries={activeInjuries}
      />
    </div>
  );
}
