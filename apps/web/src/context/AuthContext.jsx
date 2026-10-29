import React, { createContext, useContext, useState, useEffect } from 'react';
import { setIndexedDbUser, deleteUserDb } from '../db/indexeddb.js';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Purge any residual data across browser stores (SECURITY S-12, Brief Section 4)
export function purgeClientUserData() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('fh_') || k.startsWith('fitness_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  } catch (e) {
    console.warn('Storage purge error:', e);
  }
}

const BASE_USER_TEMPLATE = {
  role: 'user',
  ageConfirmed: true,
  goal: 'hypertrophy',
  experience: 'intermediate',
  equipment: ['barbell', 'dumbbell', 'bench', 'squat_rack', 'cable', 'pullup_bar'],
  maxSessionsPerWeek: 4,
  weekStartsOn: 1, // Monday
  timezone: 'Asia/Kolkata',
  locale: 'en',
  mindsetMode: false,
  totpEnabled: false,
  consents: {
    health_data: true,
    ai_coach: false,
    media_upload: true,
    photos: true,
    reminders: true,
  },
  activeInjuries: [],
  contextSettings: {
    environment: 'both',
    equipment: ['barbell', 'dumbbell', 'bench', 'squat_rack', 'cable', 'pullup_bar'],
    experience: 'intermediate',
  },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('fh_auth_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.id) {
          setIndexedDbUser(parsed.id);
        }
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [isOnboarded, setIsOnboarded] = useState(() => {
    try {
      return localStorage.getItem('fh_onboarded') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('fh_auth_user', JSON.stringify(user));
        localStorage.setItem('fh_current_user_id', user.id);
        setIndexedDbUser(user.id);
      } else {
        localStorage.removeItem('fh_auth_user');
        localStorage.removeItem('fh_current_user_id');
        setIndexedDbUser(null);
      }
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }
  }, [user]);

  // Initial fetch from backend if authenticated
  useEffect(() => {
    async function fetchMe() {
      try {
        const res = await fetch('/api/v1/session/me', { credentials: 'include' });
        if (res.ok) {
          const remoteData = await res.json();
          if (remoteData?.csrfToken) {
            localStorage.setItem('fh_csrf_token', remoteData.csrfToken);
          }
          if (remoteData?.user) {
            setUser((prev) => ({
              ...BASE_USER_TEMPLATE,
              ...prev,
              ...remoteData.user,
            }));
          }
        }
      } catch {
        // Fall back to local state
      }
    }
    fetchMe();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await fetch('/api/v1/session/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        const err = new Error(data.message || 'Invalid email or password');
        err.code = data.code;
        err.status = res.status;
        throw err;
      }

      if (data.code === 'TOTP_REQUIRED') {
        return { code: 'TOTP_REQUIRED', userId: data.userId };
      }

      if (data.code === 'AUTHENTICATED') {
        if (data.csrfToken) {
          localStorage.setItem('fh_csrf_token', data.csrfToken);
        }
        const authenticatedUser = {
          ...BASE_USER_TEMPLATE,
          ...data.user,
        };
        setUser(authenticatedUser);
        setIsOnboarded(true);
        localStorage.setItem('fh_onboarded', 'true');
        return { code: 'AUTHENTICATED', user: authenticatedUser };
      }

      return data;
    } catch (err) {
      // If network fails (e.g. offline dev test), provide clear feedback
      throw err;
    }
  };

  const verifyTotp = async ({ userId, code, recoveryCode }) => {
    const payload = { userId };
    if (code) payload.code = code;
    if (recoveryCode) payload.recoveryCode = recoveryCode;

    const res = await fetch('/api/v1/totp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok || data.code !== 'AUTHENTICATED') {
      throw new Error(data.message || 'Invalid two-factor code');
    }

    if (data.csrfToken) {
      localStorage.setItem('fh_csrf_token', data.csrfToken);
    }

    const authenticatedUser = {
      ...BASE_USER_TEMPLATE,
      ...data.user,
    };
    setUser(authenticatedUser);
    setIsOnboarded(true);
    localStorage.setItem('fh_onboarded', 'true');
    return { code: 'AUTHENTICATED', user: authenticatedUser };
  };

  const signup = async (email, password, dob, displayName, consents = {}) => {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email,
        password,
        dob,
        displayName: displayName || email.split('@')[0],
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      const err = new Error(data.message || 'Failed to create account');
      err.code = data.code;
      err.status = res.status;
      throw err;
    }

    if (data.csrfToken) {
      localStorage.setItem('fh_csrf_token', data.csrfToken);
    }

    // Auto-login if registration returned user and created session
    if (data.user) {
      const authenticatedUser = {
        ...BASE_USER_TEMPLATE,
        ...data.user,
      };
      setUser(authenticatedUser);
      setIsOnboarded(false);
    }

    return data;
  };

  const verifyEmail = async (token) => {
    const res = await fetch('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Invalid or expired verification token');
    }

    return data;
  };

  const logout = async () => {
    const currentId = user?.id;
    try {
      await fetch('/api/v1/session/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignore
    }
    if (currentId) {
      await deleteUserDb(currentId);
    }
    localStorage.removeItem('fh_csrf_token');
    purgeClientUserData();
    setUser(null);
    setIsOnboarded(false);
  };

  const updateProfile = async (patchData) => {
    // 1. Optimistic local update
    setUser((prev) => ({
      ...prev,
      ...patchData,
    }));

    // 2. Persist to API
    try {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(patchData),
      });
      if (res.ok) {
        const updated = await res.json();
        setUser((prev) => ({ ...prev, ...updated }));
        return { success: true, user: updated };
      }
    } catch {
      // Persisted locally in state & localStorage
    }
    return { success: true };
  };

  const toggleMindsetMode = async () => {
    const nextMode = !user?.mindsetMode;
    await updateProfile({ mindsetMode: nextMode });
    return nextMode;
  };

  const updateInjuries = (injuries) => {
    setUser((prev) => ({
      ...prev,
      activeInjuries: injuries,
    }));
  };

  const updateConsents = (consents) => {
    setUser((prev) => ({
      ...prev,
      consents: { ...prev?.consents, ...consents },
    }));
  };

  const completeOnboarding = (profileData) => {
    setUser((prev) => ({
      ...prev,
      ...profileData,
    }));
    setIsOnboarded(true);
    localStorage.setItem('fh_onboarded', 'true');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isOnboarded,
        login,
        verifyTotp,
        signup,
        verifyEmail,
        logout,
        updateProfile,
        toggleMindsetMode,
        updateInjuries,
        updateConsents,
        completeOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
