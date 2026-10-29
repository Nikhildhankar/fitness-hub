import React, { useState } from 'react';
import { useRouter } from '../../router/Router.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { PainButtonModal } from '../PainButtonModal.jsx';

export default function AppShell({ children, pageTitle, primaryAction }) {
  const { currentPath, navigate } = useRouter();
  const { user, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);

  // 7 Consolidated Navigation Items (Phase 6 Architecture)
  const navItems = [
    { path: '/today', label: 'Today', icon: '⚡', description: 'Daily workout & readiness' },
    { path: '/workouts', label: 'Plan', icon: '🏋️', description: 'Workout builder & routines' },
    { path: '/history', label: 'History', icon: '📊', description: 'Calendar, sessions & PRs' },
    { path: '/injuries', label: 'Injuries', icon: '🩹', description: 'Active flags & rehab' },
    { path: '/progress', label: 'Progress', icon: '📈', description: 'Check-ins & photo log' },
    { path: '/exercises', label: 'Library', icon: '📚', description: '150+ movements & safety' },
    { path: '/settings', label: 'Settings', icon: '⚙️', description: 'Profile, security & data' }
  ];

  // Specialized Direct Destinations
  const specializedItems = [
    { path: '/rehab', label: 'Physio Rehab', icon: '🩺', description: 'Phased recovery & protocols' },
    { path: '/check-ins', label: 'Weekly Check-In', icon: '📝', description: 'Weight, metrics & photos' }
  ];

  // Mobile Bottom Bar (5 items: 4 primary + Menu)
  const mobileBottomItems = [
    { path: '/today', label: 'Today', icon: '⚡' },
    { path: '/workouts', label: 'Plan', icon: '🏋️' },
    { path: '/history', label: 'History', icon: '📊' },
    { path: '/injuries', label: 'Injuries', icon: '🩹' },
    { action: 'menu', label: 'Menu', icon: '☰' }
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex flex-col md:flex-row font-sans text-stone-900">
      {/* Desktop Fixed Left Sidebar (PRD Section 3) */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 bg-white border-r border-stone-200/80 sticky top-0 h-screen p-5 shrink-0 justify-between select-none">
        <div className="space-y-6 overflow-y-auto">
          {/* Brand Mark */}
          <div
            onClick={() => navigate('/today')}
            className="flex items-center space-x-3 cursor-pointer pt-1"
          >
            <div className="w-8 h-8 rounded-xl bg-stone-900 flex items-center justify-center text-white font-black text-sm shadow-sm">
              ~
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-stone-900">
                Fitness Hub
              </span>
              <span className="block text-[10px] font-mono font-bold tracking-wider text-[#D95338] uppercase">
                Injury-Aware
              </span>
            </div>
          </div>

          {/* 7 Consolidated Navigation Destinations */}
          <nav className="space-y-1.5 pt-2">
            <div className="text-[10px] font-mono font-bold tracking-widest text-stone-400 px-3 uppercase mb-2">
              Primary Navigation
            </div>
            {navItems.map((item) => {
              const isActive =
                currentPath === item.path ||
                (item.path !== '/today' && currentPath.startsWith(item.path));
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition text-left ${
                    isActive
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <div className="flex-1 overflow-hidden">
                    <span className="block font-bold">{item.label}</span>
                    <span
                      className={`block text-[10px] truncate ${isActive ? 'text-stone-300' : 'text-stone-400'}`}
                    >
                      {item.description}
                    </span>
                  </div>
                </button>
              );
            })}

            <div className="text-[10px] font-mono font-bold tracking-widest text-stone-400 px-3 uppercase mb-2 mt-4">
              Clinical & Check-Ins
            </div>
            {specializedItems.map((item) => {
              const isActive = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition text-left ${
                    isActive
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <div className="flex-1 overflow-hidden">
                    <span className="block font-bold">{item.label}</span>
                    <span
                      className={`block text-[10px] truncate ${isActive ? 'text-stone-300' : 'text-stone-400'}`}
                    >
                      {item.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile Card & Sign out */}
        <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
          <div
            onClick={() => navigate('/settings')}
            className="flex items-center space-x-2.5 overflow-hidden cursor-pointer hover:opacity-80 transition"
          >
            <div className="w-8 h-8 rounded-full bg-stone-900 border border-stone-900 flex items-center justify-center text-white font-bold text-xs shrink-0">
              {user?.displayName?.slice(0, 1).toUpperCase() ||
                user?.email?.slice(0, 1).toUpperCase() ||
                'U'}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-bold text-stone-900 truncate">
                {user?.displayName || user?.email?.split('@')[0] || 'Athlete'}
              </div>
              <div className="text-[10px] font-mono text-stone-400 truncate">
                {user?.activeInjuries?.length
                  ? `${user.activeInjuries[0].name}`
                  : '⚙ Profile & Settings'}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            title="Sign out"
            className="text-xs font-bold text-stone-400 hover:text-rose-600 transition p-1.5"
          >
            ↪
          </button>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Global Header (PRD Section 3) */}
        <header className="sticky top-0 z-30 bg-[#FBF9F5]/90 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* Mobile Brand / Toggle */}
            <div
              onClick={() => navigate('/today')}
              className="md:hidden flex items-center space-x-2 cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-stone-900 flex items-center justify-center text-white font-black text-xs">
                ~
              </div>
              <span className="font-extrabold text-base tracking-tight text-stone-900">
                Fitness Hub
              </span>
            </div>

            <div className="hidden md:block">
              <h1 className="text-lg font-extrabold text-stone-900 tracking-tight">
                {pageTitle || 'Dashboard'}
              </h1>
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center space-x-3">
            {primaryAction}

            {/* Always-Visible Pain Button (PRD Section 3) */}
            <PainButtonModal
              onEmergencyPause={() => console.log('Session paused for emergency pain triage')}
              onSubmitReport={(r) => console.log('Safety report recorded:', r)}
            />

            {/* Profile Dropdown for mobile or quick actions */}
            <div className="relative">
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="w-8 h-8 rounded-full bg-stone-200 border border-stone-300 flex items-center justify-center text-stone-800 font-bold text-xs"
              >
                {user?.email?.slice(0, 1).toUpperCase() || 'U'}
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-stone-200 rounded-2xl shadow-xl p-2 z-50 text-xs space-y-1">
                  <div className="px-3 py-2 border-b border-stone-100 font-medium text-stone-500 truncate">
                    {user?.email}
                  </div>
                  <button
                    onClick={() => {
                      setIsProfileDropdownOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-stone-50 font-semibold text-stone-700"
                  >
                    Settings & Privacy
                  </button>
                  <button
                    onClick={() => {
                      setIsProfileDropdownOpen(false);
                      logout();
                      navigate('/');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-50 font-semibold text-rose-600"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-28 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 destinations per PRD Section 3) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-stone-950 text-white border-t border-stone-800 px-2 py-1.5 shadow-2xl">
        <div className="flex items-center justify-around text-[10px] font-mono font-bold tracking-wider">
          {mobileBottomItems.map((item, idx) => {
            const isMenu = item.action === 'menu';
            const isActive =
              !isMenu &&
              (currentPath === item.path ||
                (item.path !== '/today' && currentPath.startsWith(item.path)));
            return (
              <button
                key={idx}
                onClick={() => {
                  if (isMenu) {
                    setIsMobileMenuOpen(true);
                  } else {
                    navigate(item.path);
                  }
                }}
                className={`flex flex-col items-center py-1.5 px-3 rounded-xl transition ${
                  isActive ? 'text-[#D95338] font-extrabold' : 'text-stone-400 hover:text-white'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className="mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Menu Sheet */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="w-72 bg-white h-full p-6 space-y-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex justify-between items-center pb-4 border-b border-stone-100">
                <span className="font-extrabold text-base text-stone-900">All Sections</span>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                {navItems.map((m) => (
                  <button
                    key={m.path}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigate(m.path);
                    }}
                    className={`w-full flex items-center space-x-3 text-sm font-semibold p-3 rounded-2xl transition ${
                      currentPath === m.path ||
                      (m.path !== '/today' && currentPath.startsWith(m.path))
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                    }`}
                  >
                    <span className="text-lg">{m.icon}</span>
                    <div className="text-left">
                      <div className="font-bold">{m.label}</div>
                      <div className="text-[10px] text-stone-400 font-normal">{m.description}</div>
                    </div>
                  </button>
                ))}

                <div className="text-[10px] font-mono font-bold tracking-widest text-stone-400 px-3 uppercase pt-2 pb-1">
                  Clinical & Check-Ins
                </div>
                {specializedItems.map((m) => (
                  <button
                    key={m.path}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigate(m.path);
                    }}
                    className={`w-full flex items-center space-x-3 text-sm font-semibold p-3 rounded-2xl transition ${
                      currentPath === m.path
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                    }`}
                  >
                    <span className="text-lg">{m.icon}</span>
                    <div className="text-left">
                      <div className="font-bold">{m.label}</div>
                      <div className="text-[10px] text-stone-400 font-normal">{m.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                logout();
                navigate('/');
              }}
              className="w-full py-3 rounded-full bg-stone-100 hover:bg-rose-50 text-rose-600 font-bold text-xs"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
