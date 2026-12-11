/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach } from 'vitest';
import { purgeClientUserData } from '../src/context/AuthContext.jsx';

describe('Phase 2: Two-User Data Isolation & Cache Clean Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('purges all user keys on logout and leaves zero residual data', () => {
    const userAId = 'usr-0001-aaaa-bbbb';

    // Simulate User A active state and saved data
    localStorage.setItem(
      'fh_auth_user',
      JSON.stringify({ id: userAId, email: 'userA@test.local' })
    );
    localStorage.setItem(
      `fh_${userAId}_workout_history`,
      JSON.stringify([{ id: 'sess-1', name: 'User A Secret Workout' }])
    );
    localStorage.setItem(`fh_${userAId}_active_workout`, JSON.stringify({ id: 'workout-1' }));
    localStorage.setItem(
      `fh_${userAId}_saved_routines`,
      JSON.stringify([{ id: 'r-1', name: 'User A Routine' }])
    );
    localStorage.setItem('fh_onboarded', 'true');
    sessionStorage.setItem('fh_session_state', 'active');

    // User A logs out
    purgeClientUserData();

    // Verify localStorage has zero fh_ keys left
    expect(localStorage.getItem('fh_auth_user')).toBeNull();
    expect(localStorage.getItem(`fh_${userAId}_workout_history`)).toBeNull();
    expect(localStorage.getItem(`fh_${userAId}_active_workout`)).toBeNull();
    expect(localStorage.getItem(`fh_${userAId}_saved_routines`)).toBeNull();
    expect(sessionStorage.getItem('fh_session_state')).toBeNull();

    // Verify key scan finds zero remaining user keys
    const remainingKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('fh_')) remainingKeys.push(k);
    }
    expect(remainingKeys).toEqual([]);
  });

  it('guarantees User B starts clean and sees zero data from User A', () => {
    const userAId = 'usr-0001-aaaa-bbbb';
    const userBId = 'usr-0002-cccc-dddd';

    // User A logs in and records sensitive health and workout data
    localStorage.setItem(
      `fh_${userAId}_workout_history`,
      JSON.stringify([{ id: 'sess-A', weightKg: 85 }])
    );

    // User A logs out
    purgeClientUserData();

    // User B logs in
    localStorage.setItem(
      'fh_auth_user',
      JSON.stringify({ id: userBId, email: 'userB@test.local' })
    );

    // User B reads their workout history
    const userBHistory = localStorage.getItem(`fh_${userBId}_workout_history`);
    expect(userBHistory).toBeNull();

    // Legacy unkeyed storage fh_workout_history must not exist
    expect(localStorage.getItem('fh_workout_history')).toBeNull();

    // User B cannot access User A's data
    expect(localStorage.getItem(`fh_${userAId}_workout_history`)).toBeNull();
  });
});
