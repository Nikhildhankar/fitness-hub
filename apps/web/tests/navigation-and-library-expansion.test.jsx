/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
});
import AppShell from '../src/components/layout/AppShell.jsx';
import ExerciseLibraryPage from '../src/pages/ExerciseLibraryPage.jsx';
import { COMPREHENSIVE_EXERCISES, evaluateExerciseSafety } from '../src/data/exerciseLibraryData.js';

// Mock Auth Context
const mockUser = {
  id: 'usr_phase6_test',
  email: 'athlete@example.com',
  displayName: 'Alex Runner',
  activeInjuries: [
    {
      id: 'inj_knee_1',
      bodyPart: 'knee_r',
      name: 'Patellofemoral Pain Syndrome',
      stage: 'acute',
      severity: 5,
      isRedFlag: false,
    },
    {
      id: 'inj_shoulder_1',
      bodyPart: 'shoulder_l',
      name: 'Subacromial Impingement',
      stage: 'subacute',
      severity: 4,
      isRedFlag: false,
    },
  ],
};

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: mockUser,
    logout: vi.fn(),
  }),
}));

// Mock Router Context
let currentPath = '/today';
const mockNavigate = vi.fn((path) => {
  currentPath = path;
});

vi.mock('../src/router/Router.jsx', () => ({
  useRouter: () => ({
    currentPath,
    navigate: mockNavigate,
  }),
}));

describe('Phase 6: Navigation Consolidation & 150-Exercise Library', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPath = '/today';
  });

  describe('1. 7-Item Navigation Architecture in AppShell', () => {
    it('renders all 7 core navigation destinations in AppShell', () => {
      render(
        <AppShell pageTitle="Today">
          <div>Content</div>
        </AppShell>
      );

      // Verify the 7 primary nav labels exist in the rendered output
      expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Plan').length).toBeGreaterThan(0);
      expect(screen.getAllByText('History').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Injuries').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Progress').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Library').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Settings').length).toBeGreaterThan(0);

      // Verify mobile bottom bar contains Menu toggle
      expect(screen.getByText('Menu')).toBeTruthy();
    });

    it('navigates to the corresponding path when clicked', () => {
      render(
        <AppShell pageTitle="Today">
          <div>Content</div>
        </AppShell>
      );

      const libraryLinks = screen.getAllByText('Library');
      fireEvent.click(libraryLinks[0]);
      expect(mockNavigate).toHaveBeenCalledWith('/exercises');

      const historyLinks = screen.getAllByText('History');
      fireEvent.click(historyLinks[0]);
      expect(mockNavigate).toHaveBeenCalledWith('/history');
    });
  });

  describe('2. Comprehensive Exercise Catalog (150+ Movements)', () => {
    it('contains at least 150 exercises in the catalog', () => {
      expect(COMPREHENSIVE_EXERCISES.length).toBeGreaterThanOrEqual(150);
      expect(COMPREHENSIVE_EXERCISES.length).toBe(190);
    });

    it('includes essential core stabilization and physio movements', () => {
      const requiredNames = [
        'Dead Bug (Contralateral Reach)',
        'Kneeling Ab Wheel Rollout',
        'Standing Pallof Press',
        'Copenhagen Adductor Plank (Long Lever)',
        'Bird-Dog Contralateral Extension',
      ];

      for (const name of requiredNames) {
        const found = COMPREHENSIVE_EXERCISES.find((ex) => ex.name === name);
        expect(found).toBeDefined();
        expect(found.cues).toBeDefined();
        expect(found.cues.setup).toBeTruthy();
        expect(found.cues.execution).toBeTruthy();
        expect(found.cues.mistake).toBeTruthy();
      }
    });

    it('verifies all exercises have valid id, name, category, pattern, and equipment', () => {
      for (const ex of COMPREHENSIVE_EXERCISES) {
        expect(ex.id).toBeTruthy();
        expect(ex.name).toBeTruthy();
        expect(ex.category).toBeTruthy();
        expect(ex.pattern).toBeTruthy();
        expect(ex.equipment).toBeTruthy();
        expect(Array.isArray(ex.muscles)).toBe(true);
      }
    });
  });

  describe('3. Clinical Safety Badge Evaluation', () => {
    it('returns allow for exercises unaffected by active injuries', () => {
      const bicepCurl = COMPREHENSIVE_EXERCISES.find((ex) => ex.id === 'ex-barbell-curl');
      expect(bicepCurl).toBeDefined();

      const evaluation = evaluateExerciseSafety(bicepCurl, [
        { bodyPart: 'knee_r', name: 'Patella Tendonitis', severity: 4 },
      ]);
      expect(evaluation.status).toBe('allow');
      expect(evaluation.badge).toBe('allow');
      expect(evaluation.allowed).toBe(true);
      expect(evaluation.blocked).toBe(false);
    });

    it('returns block on deep squats when knee injury severity is high', () => {
      const squat = COMPREHENSIVE_EXERCISES.find((ex) => ex.id === 'ex-barbell-back-squat');
      expect(squat).toBeDefined();

      const evaluation = evaluateExerciseSafety(squat, [
        { bodyPart: 'knee_r', name: 'Meniscus Tear', severity: 5, stage: 'acute' },
      ]);
      expect(evaluation.status).toBe('block');
      expect(evaluation.blocked).toBe(true);
      expect(evaluation.allowed).toBe(false);
      expect(evaluation.reason).toMatch(/knee/i);
    });

    it('returns modify on bench press when shoulder impingement is present', () => {
      const bench = COMPREHENSIVE_EXERCISES.find((ex) => ex.id === 'ex-bench-barbell');
      expect(bench).toBeDefined();

      const evaluation = evaluateExerciseSafety(bench, [
        { bodyPart: 'shoulder_l', name: 'Rotator Cuff Tendinopathy', severity: 4 },
      ]);
      expect(evaluation.status).toBe('modify');
      expect(evaluation.allowed).toBe(true);
      expect(evaluation.reason).toMatch(/capsule|cuff|shoulder|tendinopathy/i);
    });

    it('returns review_required for grade 4 injuries or severity >= 8 or red flags', () => {
      const deadlift = COMPREHENSIVE_EXERCISES.find((ex) => ex.id === 'ex-deadlift-conventional');
      expect(deadlift).toBeDefined();

      const evalReview = evaluateExerciseSafety(deadlift, [
        { bodyPart: 'lumbar_spine', name: 'Acute Cauda Equina', severity: 9, isRedFlag: true },
      ]);
      expect(evalReview.status).toBe('review_required');
      expect(evalReview.blocked).toBe(true);
      expect(evalReview.reason).toMatch(/clearance|medical|clinical/i);
    });
  });

  describe('4. Exercise Library Page UI & 5-Status Filters', () => {
    it('renders the exercise library with filter controls and exercise cards', () => {
      render(<ExerciseLibraryPage />);

      expect(screen.getByText(/Clinical Catalog \(190 Movements\)/i)).toBeTruthy();
      expect(screen.getByPlaceholderText(/Search exercises by name, muscle/i)).toBeTruthy();
      expect(screen.getByText(/All Safety Levels/i)).toBeTruthy();
    });

    it('filters exercises by search text', () => {
      render(<ExerciseLibraryPage />);

      const searchInput = screen.getByPlaceholderText(/Search exercises by name, muscle/i);
      fireEvent.change(searchInput, { target: { value: 'Standing Pallof' } });

      expect(screen.getByText(/Standing Pallof Press/i)).toBeTruthy();
      expect(screen.getByText(/Showing 1 of 190 movements/i)).toBeTruthy();
    });
  });
});
