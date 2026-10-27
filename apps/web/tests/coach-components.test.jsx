/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import CoachChatDrawer from '../src/components/coach/CoachChatDrawer.jsx';
import CoachWeeklyReviewCard from '../src/components/coach/CoachWeeklyReviewCard.jsx';
import IsItWorkingCard from '../src/components/coach/IsItWorkingCard.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AI Coach UI Components (COACH-01, COACH-02, COACH-11, PROG-05, S-71, S-72)', () => {
  describe('CoachChatDrawer', () => {
    const mockMessages = [
      {
        id: 'msg-1',
        role: 'user',
        text: 'How can I train around my shoulder impingement?'
      },
      {
        id: 'msg-2',
        role: 'assistant',
        text: 'I have adapted your routine to exclude overhead presses and replace them with landmine presses.',
        explanation: [
          {
            dataUsed: 'user_injuries',
            rule: 'Excluded overhead press for active shoulder impingement'
          }
        ]
      },
      {
        id: 'msg-3',
        role: 'assistant',
        text: 'Here is your draft workout plan for this week.',
        plan: {
          id: 'draft-plan-123',
          decision: 'pending',
          proposal: {
            sessions: [
              {
                day: 'Monday Upper',
                items: [
                  {
                    exerciseId: '00000000-0000-0000-0000-000000000001',
                    prescription: { sets: 3, reps: '8-10', loadKg: 40 },
                    reason: 'Safe shoulder movement'
                  }
                ]
              }
            ]
          }
        }
      }
    ];

    it('renders drawer when open with quota and message history', () => {
      render(
        <CoachChatDrawer
          isOpen={true}
          onClose={vi.fn()}
          messages={mockMessages}
          onSendMessage={vi.fn()}
          onAcceptPlan={vi.fn()}
          onRejectPlan={vi.fn()}
          onOpenContextModal={vi.fn()}
          dailyQuota={{ messages: 5, limit: 30 }}
        />
      );

      expect(screen.getByText(/AI Training Coach/i)).toBeDefined();
      expect(screen.getByText(/Injury-Aware/i)).toBeDefined();
      expect(screen.getByText(/5 \/ 30 used \(25 left\)/i)).toBeDefined();
      expect(screen.getByText(/How can I train around my shoulder impingement\?/i)).toBeDefined();
      expect(screen.getByText(/Draft Workout Plan Proposal/i)).toBeDefined();
      expect(screen.getByText(/✓ Safety Rules Verified/i)).toBeDefined();
    });

    it('submits a user message via onSendMessage', () => {
      const handleSend = vi.fn();
      render(
        <CoachChatDrawer
          isOpen={true}
          onClose={vi.fn()}
          messages={[]}
          onSendMessage={handleSend}
          onAcceptPlan={vi.fn()}
          onRejectPlan={vi.fn()}
          onOpenContextModal={vi.fn()}
          dailyQuota={{ messages: 0, limit: 30 }}
        />
      );

      const input = screen.getByPlaceholderText(/Ask about safe substitutions/i);
      fireEvent.change(input, { target: { value: 'Can you check my squat form cues?' } });

      const sendBtn = screen.getByRole('button', { name: /Send/i });
      fireEvent.click(sendBtn);

      expect(handleSend).toHaveBeenCalledWith('Can you check my squat form cues?');
    });

    it('handles draft plan accept callback', async () => {
      const handleAccept = vi.fn().mockResolvedValue();

      render(
        <CoachChatDrawer
          isOpen={true}
          onClose={vi.fn()}
          messages={mockMessages}
          onSendMessage={vi.fn()}
          onAcceptPlan={handleAccept}
          onRejectPlan={vi.fn()}
          onOpenContextModal={vi.fn()}
          dailyQuota={{ messages: 5, limit: 30 }}
        />
      );

      const acceptBtn = screen.getByRole('button', { name: /Accept & Save/i });
      fireEvent.click(acceptBtn);
      expect(handleAccept).toHaveBeenCalledWith('draft-plan-123');
    });

    it('handles draft plan reject callback', async () => {
      const handleReject = vi.fn().mockResolvedValue();

      render(
        <CoachChatDrawer
          isOpen={true}
          onClose={vi.fn()}
          messages={mockMessages}
          onSendMessage={vi.fn()}
          onAcceptPlan={vi.fn()}
          onRejectPlan={handleReject}
          onOpenContextModal={vi.fn()}
          dailyQuota={{ messages: 5, limit: 30 }}
        />
      );

      const declineBtn = screen.getByRole('button', { name: /Decline/i });
      fireEvent.click(declineBtn);
      expect(handleReject).toHaveBeenCalledWith('draft-plan-123');
    });

    it('renders emergency medical banner when acute red flag is detected', () => {
      const emergencyMessages = [
        {
          id: 'emerg-1',
          role: 'assistant',
          text: 'I detected severe chest pain. Please stop and seek emergency care.',
          safety: {
            urgency: 'emergency',
            safetyEventId: 'evt-1'
          }
        }
      ];

      render(
        <CoachChatDrawer
          isOpen={true}
          onClose={vi.fn()}
          messages={emergencyMessages}
          onSendMessage={vi.fn()}
          onAcceptPlan={vi.fn()}
          onRejectPlan={vi.fn()}
          onOpenContextModal={vi.fn()}
          dailyQuota={{ messages: 0, limit: 30 }}
        />
      );

      expect(screen.getByText(/Emergency Medical Red Flag/i)).toBeDefined();
      expect(screen.getByText(/call emergency services \(112\)/i)).toBeDefined();
    });
  });

  describe('CoachWeeklyReviewCard', () => {
    const mockReview = {
      streak: 4,
      sessionsCompleted: 4,
      targetSessions: 4,
      strengthHighlights: ['Added 2.5kg to Goblet Squat (e1RM 62kg)', 'Completed all planned sets'],
      recoveryStatus: 'balanced',
      recoveryAssessment: 'Sleep averaged 7.8 hours. Soreness dissipated within 36 hours.',
      actionableChange: 'Add 1 warmup set on dumbbell bench press before top working sets.',
      periodLabel: 'Week 14 (Oct 20 - Oct 27)'
    };

    it('renders consistency streak, recovery status, and single actionable change (COACH-11)', () => {
      render(<CoachWeeklyReviewCard review={mockReview} onOpenCoach={vi.fn()} />);

      expect(screen.getByText(/Weekly Training Review/i)).toBeDefined();
      expect(screen.getByText('4')).toBeDefined();
      expect(screen.getByText(/weeks on track/i)).toBeDefined();
      expect(screen.getByText(/4 of 4 sessions completed/i)).toBeDefined();
      expect(screen.getByText(/balanced/i)).toBeDefined();
      expect(screen.getByText(/Added 2.5kg to Goblet Squat/i)).toBeDefined();
      expect(screen.getByText(/Recommended Action For Next Week/i)).toBeDefined();
      expect(screen.getByText(/Add 1 warmup set on dumbbell bench press/i)).toBeDefined();
    });
  });

  describe('IsItWorkingCard (PROG-05)', () => {
    const mockSummary = {
      weeksAnalyzed: 8,
      weightRatePerWeekKg: -0.25,
      currentRollingAvgKg: 76.2,
      measurements: {
        waistDeltaCm: -2.0,
        chestDeltaCm: 1.0,
        hipDeltaCm: -0.5
      },
      strengthTrends: [
        { exercise: 'Goblet Squat', changePercent: 6.0 },
        { exercise: 'Romanian Deadlift', changePercent: 5.5 }
      ],
      painTrends: [
        { region: 'Knee (R)', status: 'improving', detail: 'Patellar tendon soreness resolved' }
      ],
      conclusion: 'Strength is up 6% while waist decreased 2cm and knee pain completely resolved.'
    };

    it('prominently displays mandatory non-judgement notice (PROG-05)', () => {
      render(<IsItWorkingCard summary={mockSummary} />);

      // PROG-05 requirement check
      expect(
        screen.getByText(/Objective metrics only — no physique or photo judgement\./i)
      ).toBeDefined();

      expect(screen.getByText(/76.2/i)).toBeDefined();
      expect(screen.getByText(/-0.25 kg \/ week/i)).toBeDefined();
      expect(screen.getByText(/-2 cm/i)).toBeDefined();
      expect(screen.getByText(/Patellar tendon soreness resolved/i)).toBeDefined();
      expect(screen.getByText(/Objective Synthesis:/i)).toBeDefined();
    });
  });
});
