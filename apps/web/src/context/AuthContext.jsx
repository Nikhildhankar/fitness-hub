import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

const DEFAULT_DEMO_USER = {
  id: 'usr-demo-101',
  email: 'athlete@fitnesshub.local',
  role: 'user',
  ageConfirmed: true,
  consents: {
    health_data: true,
    ai_coach: true,
    media_upload: true,
    photos: true,
    reminders: true,
  },
  activeInjuries: [
    {
      id: 'inj-knee-1',
      area: 'knee_r',
      name: 'Right Knee',
      severity: 4,
      status: 'recovering',
      clinicianConfirmed: true,
      onsetDate: '2026-08-15',
    },
  ],
  contextSettings: {
    environment: 'both',
    equipment: ['barbell', 'dumbbell', 'cable', 'bodyweight'],
    experience: 'intermediate',
  },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('fh_auth_user');
      return stored ? JSON.parse(stored) : null;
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
      } else {
        localStorage.removeItem('fh_auth_user');
      }
    } catch (e) {
      console.warn('LocalStorage error:', e);
    }
  }, [user]);

  const login = async (email, _password) => {
    const authenticatedUser = {
      ...DEFAULT_DEMO_USER,
      email: email || DEFAULT_DEMO_USER.email,
    };
    setUser(authenticatedUser);
    setIsOnboarded(true);
    localStorage.setItem('fh_onboarded', 'true');
    return authenticatedUser;
  };

  const signup = async (email, _password, _dob, consents) => {
    const newUser = {
      ...DEFAULT_DEMO_USER,
      email,
      consents: {
        ...DEFAULT_DEMO_USER.consents,
        ...consents,
      },
    };
    setUser(newUser);
    setIsOnboarded(false);
    localStorage.setItem('fh_onboarded', 'false');
    return newUser;
  };

  const logout = () => {
    setUser(null);
    setIsOnboarded(false);
    localStorage.removeItem('fh_auth_user');
    localStorage.removeItem('fh_onboarded');
  };

  const completeOnboarding = (profileData) => {
    setUser((prev) => ({
      ...prev,
      ...profileData,
    }));
    setIsOnboarded(true);
    localStorage.setItem('fh_onboarded', 'true');
  };

  const updateInjuries = (injuries) => {
    setUser((prev) => ({
      ...prev,
      activeInjuries: injuries,
    }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isOnboarded,
        login,
        signup,
        logout,
        completeOnboarding,
        updateInjuries,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
