/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

import OnboardingWizard from '../src/components/onboarding/OnboardingWizard.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { RouterProvider } from '../src/router/Router.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 4: Intake & Onboarding Wizard Frontend Tests', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url.includes('/api/v1/me/onboarding/complete')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              completed: true,
              plan: {
                id: 'plan-starter-1',
                name: 'Starter 45m HYPERTROPHY Plan',
                sections: [
                  {
                    section: 'warmup',
                    items: [{ position: 0, prescription: { sets: 1, durationSeconds: 60 } }]
                  },
                  {
                    section: 'main',
                    items: [{ position: 0, prescription: { sets: 3, reps: '8-10' } }]
                  }
                ]
              }
            })
        });
      }

      if (url.includes('/api/v1/me/onboarding/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ currentStep: 2, stepData: {} })
        });
      }

      if (url.includes('/api/v1/me/onboarding')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ currentStep: 1, stepData: {}, completed: false })
        });
      }

      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({})
      });
    });
  });

  it('renders Step 1 with Age Gate and Consents with zero AI coach options', async () => {
    render(
      <AuthProvider>
        <RouterProvider>
          <OnboardingWizard />
        </RouterProvider>
      </AuthProvider>
    );

    expect(await screen.findByText(/Age Gate Requirement/i)).toBeDefined();
    expect(screen.getByText(/Health & Injury Data/i)).toBeDefined();
    expect(screen.getByText(/Private Progress Photos/i)).toBeDefined();
    expect(screen.getByText(/Training Reminders/i)).toBeDefined();

    // AI Coach consent must NOT exist
    expect(screen.queryByText(/AI Coach Assistance/i)).toBeNull();
  });

  it('advances through step 2 and step 3 with red-flag warning active', async () => {
    render(
      <AuthProvider>
        <RouterProvider>
          <OnboardingWizard />
        </RouterProvider>
      </AuthProvider>
    );

    // Step 1: Click Continue
    const step1Btn = await screen.findByRole('button', { name: /Continue to Training Context/i });
    fireEvent.click(step1Btn);

    // Step 2: Select Goal and click Next
    expect(await screen.findByText(/Primary Training Focus/i)).toBeDefined();
    const step2Btn = screen.getByRole('button', { name: /Next: Injury Check/i });
    fireEvent.click(step2Btn);

    // Step 3: Injury Assessment
    expect(await screen.findByText(/Primary Joint \/ Area/i)).toBeDefined();

    // Toggle Red Flags checkbox
    const redFlagCheckbox = screen.getByLabelText(/Red Flag Symptoms:/i);
    fireEvent.click(redFlagCheckbox);

    // Safety gate appears
    expect(await screen.findByText(/Clinical Safety Gate Active/i)).toBeDefined();

    // Submit button is disabled without acknowledgement
    const submitBtn = screen.getByRole('button', { name: /Generate Safe Plan/i });
    expect(submitBtn.hasAttribute('disabled')).toBe(true);

    // Acknowledge safety advice
    const ackCheckbox = screen.getByLabelText(
      /I understand and will seek professional medical care/i
    );
    fireEvent.click(ackCheckbox);

    // Submit button becomes active
    expect(submitBtn.hasAttribute('disabled')).toBe(false);

    // Click submit and verify plan review
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/Plan Verified by Clinical Rules Engine/i)).toBeDefined();
    expect(screen.getByText(/Deep-knee flexion loads filtered out/i)).toBeDefined();
  });
});
