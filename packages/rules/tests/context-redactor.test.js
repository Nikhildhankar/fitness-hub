import { describe, it, expect } from 'vitest';
import { sanitizePromptContext, redactPII } from '../src/context-redactor.js';

describe('Context Redactor & Minimization Engine (COACH-03, COACH-08, S-74)', () => {
  const mockRawContext = {
    user_id: '11111111-2222-3333-4444-555555555555',
    email: 'athlete@example.com',
    dob_enc: Buffer.from('encrypted_dob'),
    date_of_birth: '1990-05-15',
    photos: [{ url: 'https://s3.example.com/private/front.jpg' }],
    health_profile: {
      primaryGoal: 'hypertrophy',
      experienceLevel: 'intermediate',
      availableEquipment: ['barbell', 'dumbbells'],
      maxSessionsPerWeek: 4
    },
    injuries: [
      {
        area: 'lower_back',
        side: 'na',
        severity: 4,
        clinicianConfirmed: true,
        cause_enc: Buffer.from('deadlift strain'),
        diagnosis_enc: Buffer.from('L4-L5 disc protrusion')
      }
    ],
    workouts: [
      {
        date: '2026-10-25',
        perceivedEffort: 7,
        exercises: [
          {
            exerciseName: 'Incline Dumbbell Press (contact: coach@gym.org or 555-123-4567)',
            sets: 3,
            reps: 10,
            loadKg: 28,
            rpe: 8
          }
        ]
      }
    ],
    measurements: {
      weightAvg7dKg: 82.4,
      waistCm: 84.5,
      chestCm: 102.0,
      hipsCm: 98.0
    },
    readiness: {
      score: 8,
      sleepRating: 8,
      sorenessRating: 3,
      energyRating: 7
    }
  };

  it('redacts email addresses and phone numbers from user strings', () => {
    const raw = 'Please contact athlete@gym.com or (123) 456-7890 for updates';
    const redacted = redactPII(raw);
    expect(redacted).not.toContain('athlete@gym.com');
    expect(redacted).not.toContain('(123) 456-7890');
    expect(redacted).toContain('[EMAIL]');
    expect(redacted).toContain('[PHONE]');
  });

  it('permanently excludes DOB and photos from assembled prompt context (S-74)', () => {
    const allConsented = {
      workouts: true,
      measurements: true,
      readiness: true,
      health_profile: true,
      injuries: true
    };

    const sanitized = sanitizePromptContext(mockRawContext, allConsented);

    expect(sanitized.dob).toBeUndefined();
    expect(sanitized.dob_enc).toBeUndefined();
    expect(sanitized.date_of_birth).toBeUndefined();
    expect(sanitized.photos).toBeUndefined();
    expect(sanitized.email).toBeUndefined();
    expect(sanitized.user_id).toBeUndefined();
  });

  it('strips unconsented medical fields like raw free-text causes and diagnoses', () => {
    const sanitized = sanitizePromptContext(mockRawContext, { injuries: true });
    expect(sanitized.activeInjuries).toBeDefined();
    expect(sanitized.activeInjuries.length).toBe(1);
    expect(sanitized.activeInjuries[0].area).toBe('lower_back');
    expect(sanitized.activeInjuries[0].severity).toBe(4);
    // Clinical notes stripped
    expect(sanitized.activeInjuries[0].cause_enc).toBeUndefined();
    expect(sanitized.activeInjuries[0].diagnosis_enc).toBeUndefined();
  });

  it('immediately excludes unconsented sources when switched off', () => {
    // Turn off workouts and measurements
    const partialConsented = {
      workouts: false,
      measurements: false,
      readiness: true,
      health_profile: true,
      injuries: true
    };

    const sanitized = sanitizePromptContext(mockRawContext, partialConsented);

    expect(sanitized.recentWorkouts).toBeUndefined();
    expect(sanitized.measurements).toBeUndefined();
    expect(sanitized.readiness).toBeDefined();
    expect(sanitized.healthProfile).toBeDefined();
    expect(sanitized.activeInjuries).toBeDefined();
  });

  it('redacts PII from exercise names within consented workouts', () => {
    const sanitized = sanitizePromptContext(mockRawContext, { workouts: true });
    expect(sanitized.recentWorkouts).toBeDefined();
    const exName = sanitized.recentWorkouts[0].exercises[0].exerciseName;
    expect(exName).not.toContain('coach@gym.org');
    expect(exName).not.toContain('555-123-4567');
    expect(exName).toContain('[EMAIL]');
    expect(exName).toContain('[PHONE]');
  });
});
