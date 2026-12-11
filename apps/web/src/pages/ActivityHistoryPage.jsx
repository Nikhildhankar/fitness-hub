import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from '../router/Router.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { COMPREHENSIVE_EXERCISES } from '../data/exerciseLibraryData.js';

export default function ActivityHistoryPage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTimeframe, setSelectedTimeframe] = useState('all'); // 'all', '7d', '30d'
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSessionId, setExpandedSessionId] = useState(null);
  const [detailModalSession, setDetailModalSession] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list', 'calendar', 'exercise'
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [exerciseSearchQuery, setExerciseSearchQuery] = useState('');
  const [expandedExerciseName, setExpandedExerciseName] = useState(null);

  // Load sessions from API (server as single source of truth, Brief Section 4)
  useEffect(() => {
    async function fetchSessions() {
      setLoading(true);
      try {
        const res = await fetch('/api/v1/sessions?limit=50', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.items)) {
            setSessions(data.items);
            if (data.items.length > 0 && data.items[0].localDate) {
              setSelectedCalendarDate(data.items[0].localDate);
            }
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.warn('Could not fetch sessions from API, checking user offline store:', err);
      }

      // Check per-user offline store if user is signed in
      if (user?.id) {
        try {
          const local = localStorage.getItem(`fh_${user.id}_workout_history`);
          if (local) {
            const parsed = JSON.parse(local);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setSessions(parsed);
              if (parsed[0].localDate) setSelectedCalendarDate(parsed[0].localDate);
              setLoading(false);
              return;
            }
          }
        } catch {
          // ignore
        }
      }

      // True empty state for clean accounts: no pre-seeded sample sessions
      setSessions([]);
      setLoading(false);
    }

    fetchSessions();
  }, [user?.id]);

  // Filtered Sessions for List View
  const filteredSessions = useMemo(() => {
    return sessions.filter((sess) => {
      // Timeframe filter
      if (selectedTimeframe !== 'all') {
        const sessDate = new Date(sess.localDate || sess.startedAt);
        const now = new Date();
        const diffDays = (now - sessDate) / (1000 * 60 * 60 * 24);
        if (selectedTimeframe === '7d' && diffDays > 7) return false;
        if (selectedTimeframe === '30d' && diffDays > 30) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = sess.name?.toLowerCase().includes(q);
        const matchesNotes = sess.notes?.toLowerCase().includes(q);
        const matchesExercise = sess.sets?.some((s) => s.exerciseName?.toLowerCase().includes(q));
        if (!matchesName && !matchesNotes && !matchesExercise) return false;
      }

      return true;
    });
  }, [sessions, selectedTimeframe, searchQuery]);

  // Aggregate Stats
  const stats = useMemo(() => {
    const totalSessions = sessions.length;
    const totalVolume = sessions.reduce((acc, s) => acc + (s.totalVolumeKg || 0), 0);
    const avgDuration =
      totalSessions > 0
        ? Math.round(
            sessions.reduce((acc, s) => acc + (s.durationMinutes || 45), 0) / totalSessions
          )
        : 0;
    const painFreeCount = sessions.filter((s) => !s.painReported || s.painScore === 0).length;
    const safePercentage =
      totalSessions > 0 ? Math.round((painFreeCount / totalSessions) * 100) : 100;

    return { totalSessions, totalVolume, avgDuration, safePercentage };
  }, [sessions]);

  // Calendar Day Map
  const sessionsByDate = useMemo(() => {
    const map = new Map();
    sessions.forEach((s) => {
      const d = s.localDate || (s.startedAt ? s.startedAt.slice(0, 10) : null);
      if (!d) return;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(s);
    });
    return map;
  }, [sessions]);

  // Calendar Grid Days
  const calendarDays = useMemo(() => {
    const year = currentCalendarMonth.getFullYear();
    const month = currentCalendarMonth.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sun
    const adjustedFirstDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // Mon = 0
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    // Previous month filler days
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = adjustedFirstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dateStr = `${month === 0 ? year - 1 : year}-${String(month === 0 ? 12 : month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNumber: d, dateStr, isCurrentMonth: false });
    }

    // Current month days
    for (let i = 1; i <= totalDaysInMonth; i++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({ dayNumber: i, dateStr, isCurrentMonth: true });
    }

    // Next month filler days to complete standard 35 or 42 grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const dateStr = `${month === 11 ? year + 1 : year}-${String(month === 11 ? 1 : month + 2).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({ dayNumber: i, dateStr, isCurrentMonth: false });
    }

    return days;
  }, [currentCalendarMonth]);

  // Sessions for Selected Calendar Day
  const selectedDaySessions = useMemo(() => {
    return sessionsByDate.get(selectedCalendarDate) || [];
  }, [sessionsByDate, selectedCalendarDate]);

  // Per-Exercise Aggregations
  const exerciseStatsList = useMemo(() => {
    const map = new Map();

    sessions.forEach((sess) => {
      if (!Array.isArray(sess.sets)) return;
      sess.sets.forEach((st) => {
        const name = st.exerciseName || 'Unspecified Exercise';
        if (!map.has(name)) {
          map.set(name, {
            name,
            totalSets: 0,
            totalReps: 0,
            totalVolumeKg: 0,
            maxWeightKg: 0,
            max1RM: 0,
            bestSet: null,
            sessions: []
          });
        }

        const ex = map.get(name);
        ex.totalSets += 1;
        const reps = Number(st.reps) || 0;
        const weight = Number(st.weightKg) || 0;
        ex.totalReps += reps;
        const vol = reps * weight;
        ex.totalVolumeKg += vol;

        if (weight > ex.maxWeightKg) {
          ex.maxWeightKg = weight;
        }

        // Calculate estimated 1RM using Epley formula: w * (1 + r/30)
        if (weight > 0 && reps > 0 && reps <= 15) {
          const e1rm = Math.round(weight * (1 + reps / 30));
          if (e1rm > ex.max1RM) {
            ex.max1RM = e1rm;
            ex.bestSet = { weight, reps, rpe: st.rpe, date: sess.localDate };
          }
        }

        // Add to session occurrences
        let sessEntry = ex.sessions.find((s) => s.sessionId === sess.id);
        if (!sessEntry) {
          sessEntry = {
            sessionId: sess.id,
            sessionName: sess.name,
            localDate: sess.localDate,
            sets: []
          };
          ex.sessions.push(sessEntry);
        }
        sessEntry.sets.push(st);
      });
    });

    return Array.from(map.values()).sort((a, b) => b.totalVolumeKg - a.totalVolumeKg);
  }, [sessions]);

  // Filtered Per-Exercise List
  const filteredExerciseStats = useMemo(() => {
    if (!exerciseSearchQuery.trim()) return exerciseStatsList;
    const q = exerciseSearchQuery.toLowerCase();
    return exerciseStatsList.filter((ex) => ex.name.toLowerCase().includes(q));
  }, [exerciseStatsList, exerciseSearchQuery]);

  // CSV Export (PRD Section 8 / Data Ownership)
  const exportHistoryCsv = () => {
    if (sessions.length === 0) {
      showToast('No workout sessions to export.');
      return;
    }

    let csvContent =
      'Date,Session Name,Duration (min),RPE (1-10),Volume (kg),Pain Reported,Pain Score,Notes\n';
    sessions.forEach((s) => {
      const cleanNotes = (s.notes || '').replace(/"/g, '""');
      csvContent += `"${s.localDate || ''}","${s.name || ''}",${s.durationMinutes || 0},${s.perceivedEffort || 7},${s.totalVolumeKg || 0},"${s.painReported ? 'YES' : 'NO'}",${s.painScore || 0},"${cleanNotes}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `fitness-hub-workout-history-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('✓ Workout history exported as CSV.');
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-200/80 pb-6">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono font-bold tracking-wider uppercase text-[#D95338]">
            <span>Activity Ledger</span>
            <span>•</span>
            <span>Zero Nutrition</span>
            <span>•</span>
            <span>Verified Sets</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mt-1">
            Activity & Workout History
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-2xl">
            Chronological audit of completed workouts, volume lifted (kg), effort ratings (RPE), and
            injury-sparing pain records.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={exportHistoryCsv}
            className="px-4 py-2.5 rounded-full border border-stone-300 hover:border-stone-900 bg-white text-stone-800 text-xs font-bold transition flex items-center space-x-2 shadow-sm"
          >
            <span>📥</span>
            <span>Export History (CSV)</span>
          </button>
          <button
            onClick={() => navigate('/workouts')}
            className="px-5 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition flex items-center space-x-2 shadow-sm"
          >
            <span>+</span>
            <span>Start New Session</span>
          </button>
        </div>
      </div>

      {/* Aggregate Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400">
            Total Completed
          </div>
          <div className="text-2xl sm:text-3xl font-black text-stone-900">
            {stats.totalSessions}{' '}
            <span className="text-sm font-semibold text-stone-500">sessions</span>
          </div>
          <div className="text-[11px] text-stone-500">Audit-tracked in database</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400">
            Cumulative Volume
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#D95338]">
            {(stats.totalVolume / 1000).toFixed(1)}k{' '}
            <span className="text-sm font-semibold text-stone-500">kg</span>
          </div>
          <div className="text-[11px] text-stone-500">Total tonnage moved</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400">
            Average Duration
          </div>
          <div className="text-2xl sm:text-3xl font-black text-stone-900">
            {stats.avgDuration} <span className="text-sm font-semibold text-stone-500">min</span>
          </div>
          <div className="text-[11px] text-stone-500">Per scheduled session</div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400">
            Pain-Free Ratio
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {stats.safePercentage}%
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold">Injury-conscious pacing</div>
        </div>
      </div>

      {/* Main View Mode Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-100 p-1.5 rounded-2xl border border-stone-200">
        <div className="flex items-center space-x-1 w-full sm:w-auto">
          <button
            onClick={() => setViewMode('list')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              viewMode === 'list'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span>📋</span>
            <span>List View</span>
          </button>
          <button
            onClick={() => setViewMode('calendar')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              viewMode === 'calendar'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span>📅</span>
            <span>Calendar View</span>
          </button>
          <button
            onClick={() => setViewMode('exercise')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
              viewMode === 'exercise'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <span>📈</span>
            <span>Per-Exercise View</span>
          </button>
        </div>

        {viewMode === 'list' && (
          <div className="flex items-center space-x-2 px-2 text-xs font-medium text-stone-500">
            <span>Showing {filteredSessions.length} sessions</span>
          </div>
        )}
      </div>

      {/* 1. LIST VIEW */}
      {viewMode === 'list' && (
        <div className="space-y-6">
          {/* Filter and Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-stone-200">
            <div className="flex items-center space-x-2">
              {['all', '7d', '30d'].map((tf) => (
                <button
                  key={tf}
                  onClick={() => setSelectedTimeframe(tf)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    selectedTimeframe === tf
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  {tf === 'all' ? 'All Time' : tf === '7d' ? 'Last 7 Days' : 'Last 30 Days'}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exercises, notes, splits..."
                className="w-full pl-8 pr-4 py-1.5 rounded-xl border border-stone-200 text-xs bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
              <span className="absolute left-2.5 top-2 text-stone-400 text-xs">🔍</span>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1.5 text-stone-400 hover:text-stone-700 text-xs"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* List Cards */}
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-12 text-stone-400 text-xs font-mono">
                Loading workout history...
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="bg-white border-2 border-dashed border-stone-200 rounded-[28px] p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center text-xl mx-auto text-stone-500">
                  📊
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-stone-900">
                    No workout sessions found
                  </h3>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    No sessions match your search or filter criteria. Start a workout to record sets
                    and volume.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/workouts')}
                  className="px-5 py-2.5 rounded-full bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 transition"
                >
                  Go to Workout Builder →
                </button>
              </div>
            ) : (
              filteredSessions.map((session) => {
                const isExpanded = expandedSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className="bg-white border border-stone-200/90 rounded-[24px] shadow-sm hover:border-stone-300 transition overflow-hidden"
                  >
                    <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md bg-stone-100 text-stone-700 font-mono font-bold text-[10px] tracking-wider uppercase">
                            {session.localDate}
                          </span>
                          {session.painReported ? (
                            <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-mono font-bold text-[10px] flex items-center space-x-1">
                              <span>⚠</span>
                              <span>
                                Pain Sensation ({session.painScore}/10 -{' '}
                                {session.painRegion || 'Adapted'})
                              </span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[10px] flex items-center space-x-1">
                              <span>✓</span>
                              <span>Pain Free (0/10)</span>
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-md bg-stone-900 text-white font-mono font-bold text-[10px]">
                            RPE {session.perceivedEffort}
                          </span>
                        </div>

                        <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                          {session.name}
                        </h2>

                        {session.notes && (
                          <p className="text-xs text-stone-600 line-clamp-1 italic">
                            "{session.notes}"
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-4 border-t md:border-t-0 pt-3 md:pt-0 border-stone-100">
                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Volume
                          </div>
                          <div className="text-sm font-black text-stone-900">
                            {session.totalVolumeKg?.toLocaleString() || 0} kg
                          </div>
                        </div>

                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Sets
                          </div>
                          <div className="text-sm font-black text-stone-900">
                            {session.totalSets || session.sets?.length || 0}
                          </div>
                        </div>

                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Duration
                          </div>
                          <div className="text-sm font-black text-stone-900">
                            {session.durationMinutes} min
                          </div>
                        </div>

                        <button
                          onClick={() => setExpandedSessionId(isExpanded ? null : session.id)}
                          className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100 transition shrink-0"
                        >
                          {isExpanded ? 'Hide Details ▲' : 'View Sets ▼'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-stone-100 bg-stone-50/70 p-5 sm:p-6 space-y-4 animate-fadeIn">
                        <div className="flex justify-between items-center">
                          <h3 className="text-xs font-mono font-bold tracking-wider text-stone-500 uppercase">
                            Exercise & Set Log ({session.sets?.length || 0} recorded sets)
                          </h3>
                          <button
                            onClick={() => setDetailModalSession(session)}
                            className="text-xs font-bold text-[#D95338] hover:underline"
                          >
                            Open Full Screen Audit Modal ↗
                          </button>
                        </div>

                        {session.sets && session.sets.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-xs">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-stone-100/80 text-stone-500 font-mono text-[10px] uppercase border-b border-stone-200">
                                <tr>
                                  <th className="py-2.5 px-3">#</th>
                                  <th className="py-2.5 px-3">Exercise</th>
                                  <th className="py-2.5 px-3">Type</th>
                                  <th className="py-2.5 px-3">Weight (kg)</th>
                                  <th className="py-2.5 px-3">Reps</th>
                                  <th className="py-2.5 px-3">RPE</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100 font-medium text-stone-800">
                                {session.sets.map((st, sIdx) => (
                                  <tr key={sIdx} className="hover:bg-stone-50/50 transition">
                                    <td className="py-2.5 px-3 font-mono text-stone-400">
                                      {st.setIndex || sIdx + 1}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-stone-900">
                                      {st.exerciseName || 'Exercise'}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      {st.isWarmup ? (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-mono font-bold">
                                          Warm-up
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-mono font-bold">
                                          Working
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono font-bold">
                                      {st.weightKg > 0 ? `${st.weightKg} kg` : 'Bodyweight'}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono">{st.reps}</td>
                                    <td className="py-2.5 px-3 font-mono text-stone-600">
                                      {st.rpe ? `RPE ${st.rpe}` : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="text-xs text-stone-400 italic">
                            No set-by-set telemetry logged for this session.
                          </div>
                        )}

                        {session.notes && (
                          <div className="p-3.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-700 space-y-1">
                            <div className="font-bold text-stone-900">
                              Post-Workout Athlete Notes:
                            </div>
                            <p className="text-stone-600 leading-relaxed">{session.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 2. CALENDAR & DAY VIEW */}
      {viewMode === 'calendar' && (
        <div className="space-y-6">
          {/* Calendar Card */}
          <div className="bg-white rounded-[28px] border border-stone-200/90 p-6 shadow-sm space-y-6">
            {/* Calendar Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-black text-stone-900">
                  {currentCalendarMonth.toLocaleString('default', {
                    month: 'long',
                    year: 'numeric'
                  })}
                </h3>
                <span className="text-xs font-mono text-stone-400 bg-stone-100 px-2.5 py-0.5 rounded-full font-bold">
                  {sessions.length} recorded workouts
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    const prev = new Date(
                      currentCalendarMonth.getFullYear(),
                      currentCalendarMonth.getMonth() - 1,
                      1
                    );
                    setCurrentCalendarMonth(prev);
                  }}
                  className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 transition"
                  title="Previous Month"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCurrentCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedCalendarDate(now.toISOString().slice(0, 10));
                  }}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-bold hover:bg-stone-100 text-stone-700 transition"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = new Date(
                      currentCalendarMonth.getFullYear(),
                      currentCalendarMonth.getMonth() + 1,
                      1
                    );
                    setCurrentCalendarMonth(next);
                  }}
                  className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 transition"
                  title="Next Month"
                >
                  ▶
                </button>
              </div>
            </div>

            {/* Weekday Labels (Mon - Sun) */}
            <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
              <div>Sun</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {calendarDays.map((day, idx) => {
                const daySessions = sessionsByDate.get(day.dateStr) || [];
                const hasSession = daySessions.length > 0;
                const isSelected = selectedCalendarDate === day.dateStr;
                const hasPain = daySessions.some((s) => s.painReported);

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedCalendarDate(day.dateStr)}
                    className={`min-h-[64px] sm:min-h-[76px] p-2 rounded-2xl border text-left flex flex-col justify-between transition relative ${
                      isSelected
                        ? 'border-stone-900 bg-stone-900 text-white shadow-md ring-2 ring-stone-900/20'
                        : hasSession
                          ? 'border-[#D95338]/30 bg-orange-50/40 hover:border-stone-400 text-stone-900'
                          : day.isCurrentMonth
                            ? 'border-stone-100 bg-stone-50/60 hover:bg-stone-100/80 text-stone-700'
                            : 'border-transparent bg-stone-50/20 text-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold font-mono ${isSelected ? 'text-white' : ''}`}
                      >
                        {day.dayNumber}
                      </span>
                      {hasPain && (
                        <span className="text-[10px]" title="Pain reported">
                          ⚠
                        </span>
                      )}
                    </div>

                    {hasSession && (
                      <div className="mt-1">
                        <div
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#D95338] text-white shadow-xs'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                          <span>
                            {daySessions.length} {daySessions.length === 1 ? 'log' : 'logs'}
                          </span>
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* DAY VIEW: Selected Date Details */}
          <div className="bg-white rounded-[28px] border border-stone-200/90 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#D95338] tracking-wider">
                  Day View Audit
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-0.5">
                  Workout Ledger for {selectedCalendarDate}
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-stone-500 bg-stone-100 px-3 py-1 rounded-full">
                {selectedDaySessions.length}{' '}
                {selectedDaySessions.length === 1 ? 'session' : 'sessions'} completed
              </span>
            </div>

            {selectedDaySessions.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center text-stone-400 mx-auto text-lg">
                  📅
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-stone-800">
                    No workout sessions logged on this day
                  </div>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    Rest day or session not yet recorded. Click any highlighted date in the calendar
                    above to inspect sets.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {selectedDaySessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-5 rounded-2xl bg-stone-50/80 border border-stone-200 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="text-base font-extrabold text-stone-900">{sess.name}</h4>
                          <span className="px-2 py-0.5 rounded-full bg-stone-900 text-white font-mono text-[10px] font-bold">
                            RPE {sess.perceivedEffort}
                          </span>
                          {sess.painReported ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                              Pain: {sess.painScore}/10
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                              ✓ 0/10 Pain-free
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 mt-1">
                          Duration: {sess.durationMinutes} min • Volume:{' '}
                          {sess.totalVolumeKg?.toLocaleString() || 0} kg
                        </div>
                      </div>

                      <button
                        onClick={() => setDetailModalSession(sess)}
                        className="px-3.5 py-1.5 rounded-full border border-stone-300 bg-white text-xs font-bold text-stone-800 hover:border-stone-900 transition"
                      >
                        Inspect Details ↗
                      </button>
                    </div>

                    {sess.sets && sess.sets.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-stone-100 text-stone-500 font-mono text-[10px] uppercase">
                            <tr>
                              <th className="py-2 px-3">#</th>
                              <th className="py-2 px-3">Exercise</th>
                              <th className="py-2 px-3">Type</th>
                              <th className="py-2 px-3">Load (kg)</th>
                              <th className="py-2 px-3">Reps</th>
                              <th className="py-2 px-3">RPE</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 font-medium text-stone-800">
                            {sess.sets.map((st, i) => (
                              <tr key={i} className="hover:bg-stone-50/50">
                                <td className="py-2 px-3 font-mono text-stone-400">#{i + 1}</td>
                                <td className="py-2 px-3 font-bold text-stone-900">
                                  {st.exerciseName}
                                </td>
                                <td className="py-2 px-3 text-stone-500">
                                  {st.isWarmup ? 'Warm-up' : 'Working'}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold">
                                  {st.weightKg > 0 ? `${st.weightKg} kg` : 'Bodyweight'}
                                </td>
                                <td className="py-2 px-3 font-mono">{st.reps}</td>
                                <td className="py-2 px-3 font-mono text-stone-600">
                                  {st.rpe ? `RPE ${st.rpe}` : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {sess.notes && (
                      <div className="p-3 rounded-xl bg-white border border-stone-200 text-xs text-stone-600 italic">
                        "{sess.notes}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PER-EXERCISE PROGRESSION VIEW */}
      {viewMode === 'exercise' && (
        <div className="space-y-6">
          {/* Search Exercise Bar */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                value={exerciseSearchQuery}
                onChange={(e) => setExerciseSearchQuery(e.target.value)}
                placeholder="Search tracked exercises (e.g., Squat, Bench, Row)..."
                className="w-full pl-8 pr-4 py-2 rounded-xl border border-stone-200 text-xs bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
              <span className="absolute left-2.5 top-2.5 text-stone-400 text-xs">🔍</span>
              {exerciseSearchQuery && (
                <button
                  onClick={() => setExerciseSearchQuery('')}
                  className="absolute right-2.5 top-2 text-stone-400 hover:text-stone-700 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="text-xs font-mono font-bold text-stone-500">
              {filteredExerciseStats.length} Unique Exercises Tracked
            </div>
          </div>

          {/* Exercise Progression Cards */}
          {filteredExerciseStats.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-stone-200 rounded-[28px] p-12 text-center space-y-3">
              <div className="text-2xl">📈</div>
              <h3 className="text-sm font-bold text-stone-900">No exercise metrics recorded</h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Log completed workouts in the Workout Builder or Today session to unlock automated
                PR calculation and lifetime volume tracking.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredExerciseStats.map((ex) => {
                const isExpanded = expandedExerciseName === ex.name;
                return (
                  <div
                    key={ex.name}
                    className="bg-white rounded-[24px] border border-stone-200/90 shadow-sm overflow-hidden hover:border-stone-300 transition"
                  >
                    <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-black text-stone-900 tracking-tight">
                            {ex.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-mono text-[10px] font-bold">
                            {ex.sessions.length} {ex.sessions.length === 1 ? 'session' : 'sessions'}
                          </span>
                        </div>

                        {/* PR Highlights */}
                        <div className="flex flex-wrap items-center gap-2">
                          {ex.maxWeightKg > 0 ? (
                            <>
                              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[11px] flex items-center space-x-1">
                                <span>🏆 PR:</span>
                                <span>
                                  {ex.maxWeightKg} kg {ex.bestSet ? `× ${ex.bestSet.reps}` : ''}
                                </span>
                              </span>
                              {ex.max1RM > 0 && (
                                <span className="px-2.5 py-1 rounded-md bg-stone-100 text-stone-700 font-mono font-bold text-[11px]">
                                  Est. 1RM: {ex.max1RM} kg
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md bg-stone-100 text-stone-600 font-mono text-[11px]">
                              Bodyweight Movement ({ex.totalReps} total reps)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-4 border-t md:border-t-0 pt-3 md:pt-0 border-stone-100">
                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Volume
                          </div>
                          <div className="text-sm font-black text-stone-900">
                            {ex.totalVolumeKg.toLocaleString()} kg
                          </div>
                        </div>

                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Total Sets
                          </div>
                          <div className="text-sm font-black text-stone-900">{ex.totalSets}</div>
                        </div>

                        <div className="text-center px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-100">
                          <div className="text-[10px] font-mono text-stone-400 font-bold uppercase">
                            Total Reps
                          </div>
                          <div className="text-sm font-black text-stone-900">{ex.totalReps}</div>
                        </div>

                        <button
                          onClick={() => setExpandedExerciseName(isExpanded ? null : ex.name)}
                          className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100 transition shrink-0"
                        >
                          {isExpanded ? 'Hide Progression ▲' : 'View History ▼'}
                        </button>
                      </div>
                    </div>

                    {/* Expandable History Table for Exercise */}
                    {isExpanded && (
                      <div className="border-t border-stone-100 bg-stone-50/70 p-5 sm:p-6 space-y-4 animate-fadeIn">
                        <h4 className="text-xs font-mono font-bold text-stone-500 uppercase tracking-wider">
                          Historical Session Occurrences for {ex.name}
                        </h4>
                        <div className="space-y-3">
                          {ex.sessions.map((sessOcc, sIdx) => (
                            <div
                              key={sIdx}
                              className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-2"
                            >
                              <div className="flex justify-between items-center text-xs">
                                <div className="font-bold text-stone-900">
                                  {sessOcc.localDate} • {sessOcc.sessionName}
                                </div>
                                <div className="font-mono text-stone-500 text-[11px]">
                                  {sessOcc.sets.length} sets completed
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                                {sessOcc.sets.map((st, i) => (
                                  <div
                                    key={i}
                                    className="p-2 rounded-lg bg-stone-50 border border-stone-100 flex justify-between"
                                  >
                                    <span className="text-stone-400">Set {i + 1}:</span>
                                    <span className="font-bold text-stone-800">
                                      {st.weightKg > 0 ? `${st.weightKg}kg` : 'BW'} × {st.reps}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full Screen Audit Modal */}
      {detailModalSession && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] border border-stone-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl animate-scaleUp">
            <div className="flex justify-between items-start border-b border-stone-100 pb-4">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#D95338] tracking-wider">
                  Session Detail Audit
                </span>
                <h3 className="text-xl font-extrabold text-stone-900 mt-1">
                  {detailModalSession.name}
                </h3>
                <div className="text-xs text-stone-500 font-mono mt-0.5">
                  Logged on {detailModalSession.localDate} • Duration:{' '}
                  {detailModalSession.durationMinutes} min
                </div>
              </div>
              <button
                onClick={() => setDetailModalSession(null)}
                className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 font-bold hover:bg-stone-200 transition"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-center">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Total Volume
                </div>
                <div className="text-base font-black text-stone-900">
                  {detailModalSession.totalVolumeKg?.toLocaleString()} kg
                </div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-center">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Average Effort
                </div>
                <div className="text-base font-black text-stone-900">
                  RPE {detailModalSession.perceivedEffort}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-center">
                <div className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                  Pain Status
                </div>
                <div
                  className={`text-base font-black ${detailModalSession.painReported ? 'text-amber-700' : 'text-emerald-700'}`}
                >
                  {detailModalSession.painReported
                    ? `${detailModalSession.painScore}/10`
                    : '0/10 Safe'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                Full Exercise Telemetry ({detailModalSession.sets?.length || 0} sets)
              </h4>
              <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-100 text-stone-500 font-mono text-[10px] uppercase">
                    <tr>
                      <th className="p-2.5">Set</th>
                      <th className="p-2.5">Exercise</th>
                      <th className="p-2.5">Weight</th>
                      <th className="p-2.5">Reps</th>
                      <th className="p-2.5">RPE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {detailModalSession.sets?.map((st, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-mono text-stone-400">#{i + 1}</td>
                        <td className="p-2.5 font-bold text-stone-900">{st.exerciseName}</td>
                        <td className="p-2.5 font-mono">
                          {st.weightKg > 0 ? `${st.weightKg} kg` : 'Bodyweight'}
                        </td>
                        <td className="p-2.5 font-mono">{st.reps}</td>
                        <td className="p-2.5 font-mono">{st.rpe ? `RPE ${st.rpe}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {detailModalSession.notes && (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1">
                <div className="text-xs font-bold text-stone-800">
                  Athlete Reflection & Observations
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">{detailModalSession.notes}</p>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setDetailModalSession(null)}
                className="px-6 py-2.5 rounded-full bg-stone-900 text-white font-bold text-xs hover:bg-stone-800 transition"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
