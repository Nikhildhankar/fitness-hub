/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import ActivityHistoryPage from '../src/pages/ActivityHistoryPage.jsx';
import ProgramsPage, { PERIODIZED_PROGRAMS } from '../src/pages/ProgramsPage.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';

const mockNavigate = vi.fn();
vi.mock('../src/router/Router.jsx', () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    currentPath: '/history'
  })
}));

const mockUser = {
  id: 'usr-phase5-test',
  email: 'athlete@example.com',
  displayName: 'Athlete Five'
};

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: mockUser
  }),
  AuthProvider: ({ children }) => <div>{children}</div>
}));

const CURRENT_YM = new Date().toISOString().slice(0, 7);

const sampleSessions = [
  {
    id: 'sess-101',
    name: 'Upper Body Strength Push',
    localDate: `${CURRENT_YM}-25`,
    startedAt: `${CURRENT_YM}-25T10:00:00Z`,
    durationMinutes: 50,
    perceivedEffort: 8,
    totalVolumeKg: 4200,
    painReported: false,
    painScore: 0,
    notes: 'Good chest pump, smooth reps on bench',
    sets: [
      {
        setIndex: 1,
        exerciseName: 'Barbell Flat Bench Press',
        isWarmup: true,
        weightKg: 40,
        reps: 10,
        rpe: 6
      },
      {
        setIndex: 2,
        exerciseName: 'Barbell Flat Bench Press',
        isWarmup: false,
        weightKg: 80,
        reps: 8,
        rpe: 8
      },
      {
        setIndex: 3,
        exerciseName: 'Barbell Flat Bench Press',
        isWarmup: false,
        weightKg: 85,
        reps: 6,
        rpe: 8.5
      },
      {
        setIndex: 4,
        exerciseName: 'Incline Dumbbell Press',
        isWarmup: false,
        weightKg: 30,
        reps: 10,
        rpe: 8
      }
    ]
  },
  {
    id: 'sess-102',
    name: 'Lower Body Posterior & Core',
    localDate: '2026-10-27',
    startedAt: '2026-10-27T14:30:00Z',
    durationMinutes: 45,
    perceivedEffort: 7,
    totalVolumeKg: 3800,
    painReported: true,
    painScore: 2,
    painRegion: 'Right hamstring tightness',
    notes: 'Mild twinge, kept load conservative',
    sets: [
      {
        setIndex: 1,
        exerciseName: 'Trap Bar Deadlift',
        isWarmup: false,
        weightKg: 100,
        reps: 5,
        rpe: 7
      },
      {
        setIndex: 2,
        exerciseName: 'Trap Bar Deadlift',
        isWarmup: false,
        weightKg: 110,
        reps: 5,
        rpe: 7.5
      },
      { setIndex: 3, exerciseName: 'Dead Bug', isWarmup: false, weightKg: 0, reps: 15, rpe: 6 }
    ]
  }
];

function renderWithProviders(ui) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

describe('Phase 5: Activity History Calendar, Day, and Per-Exercise Views', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem(`fh_${mockUser.id}_workout_history`, JSON.stringify(sampleSessions));
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('/api/v1/sessions')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ items: sampleSessions, total: sampleSessions.length })
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({})
      });
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders default List View with session details and aggregate stats', async () => {
    renderWithProviders(<ActivityHistoryPage />);

    await waitFor(() => {
      expect(screen.getByText('Upper Body Strength Push')).toBeTruthy();
      expect(screen.getByText('Lower Body Posterior & Core')).toBeTruthy();
    });

    // Check aggregates
    expect(screen.getByText(/Showing 2 sessions/i)).toBeTruthy();
    expect(screen.getByText(/8.0k/)).toBeTruthy(); // 4200 + 3800 = 8000 kg = 8.0k
  });

  it('switches to Calendar View and displays Day View audit on date selection', async () => {
    renderWithProviders(<ActivityHistoryPage />);

    await waitFor(() => {
      expect(screen.getByText('Upper Body Strength Push')).toBeTruthy();
    });

    // Switch to Calendar View
    const calendarTab = screen.getByRole('button', { name: /Calendar View/i });
    fireEvent.click(calendarTab);

    // Verify calendar headers and day view ledger header
    expect(screen.getByText(/Day View Audit/i)).toBeTruthy();
    expect(screen.getByText(/Mon/i)).toBeTruthy();
    expect(screen.getByText(/Sun/i)).toBeTruthy();

    const dayButtons = screen.getAllByRole('button');
    const day25 = dayButtons.find((b) => b.textContent && b.textContent.includes('25'));
    if (day25) fireEvent.click(day25);

    await waitFor(() => {
      expect(screen.getByText(new RegExp(`Workout Ledger for ${CURRENT_YM}-25`, 'i'))).toBeTruthy();
    });
  });

  it('switches to Per-Exercise View and calculates PRs and estimated 1RM', async () => {
    renderWithProviders(<ActivityHistoryPage />);

    await waitFor(() => {
      expect(screen.getByText('Upper Body Strength Push')).toBeTruthy();
    });

    // Switch to Per-Exercise View
    const exerciseTab = screen.getByRole('button', { name: /Per-Exercise View/i });
    fireEvent.click(exerciseTab);

    // Verify exercises aggregated
    await waitFor(() => {
      expect(screen.getByText(/Barbell Flat Bench Press/i)).toBeTruthy();
      expect(screen.getByText(/Trap Bar Deadlift/i)).toBeTruthy();
      expect(screen.getByText(/Dead Bug/i)).toBeTruthy();
    });

    // Check PR calculation for Barbell Flat Bench Press:
    // Max weight was 85 kg (set 3: 85kg x 6). Epley 1RM = 85 * (1 + 6/30) = 85 * 1.2 = 102 kg
    expect(screen.getByText(/85 kg × 6/i)).toBeTruthy();
    expect(screen.getByText(/Est. 1RM: 102 kg/i)).toBeTruthy();

    // Check search filtering in exercise view
    const searchInput = screen.getByPlaceholderText(/Search tracked exercises/i);
    fireEvent.change(searchInput, { target: { value: 'Deadlift' } });

    expect(screen.getByText(/Trap Bar Deadlift/i)).toBeTruthy();
    expect(screen.queryByText(/Barbell Flat Bench Press/i)).toBeNull();
  });
});

describe('Phase 5: ProgramsPage Separation and Read-Only Catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders curated master programs as reference catalog and does NOT have Train Day 1 Now bypass', () => {
    renderWithProviders(<ProgramsPage />);

    expect(screen.getByText('Program Library')).toBeTruthy();
    expect(screen.getByText(/Curated Periodized Reference Blocks/i)).toBeTruthy();
    expect(screen.getByText(/Master Template Catalog:/i)).toBeTruthy();

    // Verify "Train Day 1 Now" bypass button is NOT present anywhere on the page
    expect(screen.queryByText(/Train Day 1 Now/i)).toBeNull();

    // Open syllabus modal for first program
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect Syllabus/i });
    fireEvent.click(inspectButtons[0]);

    // In modal, ensure no "Train Day 1 Now"
    expect(screen.queryByText(/Train Day 1 Now/i)).toBeNull();
    // Ensure "Use this Program (Copy to My Plans)" is present
    expect(
      screen.getByRole('button', { name: /Use this Program \(Copy to My Plans\)/i })
    ).toBeTruthy();
  });

  it('clicking Use this Program copies template routines to user saved routines in Workout Builder', () => {
    renderWithProviders(<ProgramsPage />);

    const useButtons = screen.getAllByRole('button', { name: /Use this Program/i });
    fireEvent.click(useButtons[0]);

    // Check that routines were saved in local storage under user-partitioned key
    const savedKey = `fh_${mockUser.id}_saved_routines`;
    const savedRoutines = JSON.parse(localStorage.getItem(savedKey) || '[]');
    expect(savedRoutines.length).toBeGreaterThan(0);
    expect(savedRoutines[0].origin).toBe('program_template');
    expect(savedRoutines[0].name).toContain(PERIODIZED_PROGRAMS[0].name);

    // Navigates to /workouts (Workout Builder)
    expect(mockNavigate).toHaveBeenCalledWith('/workouts');
  });
});
