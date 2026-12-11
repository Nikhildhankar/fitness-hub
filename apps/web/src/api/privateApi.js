/**
 * Private API Client (apps/web/src/api/privateApi.js)
 * High-level, standardized client for authenticated user-scoped endpoints.
 * Automatically relies on standard fetch with credentials and CSRF interceptor.
 */

const API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
    ? String(import.meta.env.VITE_API_URL).replace(/\/$/, '')
    : '';

async function request(endpoint, options = {}) {
  const url = endpoint.startsWith('/') ? `${API_BASE}${endpoint}` : endpoint;
  const config = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  };

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  const data = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    error.code = data?.code || 'API_ERROR';
    error.details = data?.details || null;
    throw error;
  }

  return data;
}

export const privateApi = {
  // 1. User Account & Consents
  me: {
    get: () => request('/api/v1/me'),
    update: (data) => request('/api/v1/me', { method: 'PATCH', body: data }),
    getConsents: () => request('/api/v1/consents'),
    updateConsent: (consentType, granted) =>
      request('/api/v1/consents', { method: 'POST', body: { consentType, granted } }),
    getOnboarding: () => request('/api/v1/me/onboarding'),
    saveOnboardingStep: (step, data) =>
      request(`/api/v1/me/onboarding/${step}`, { method: 'POST', body: data }),
    completeOnboarding: () => request('/api/v1/me/onboarding/complete', { method: 'POST' })
  },

  // 2. Injuries & Health Profile
  injuries: {
    list: () => request('/api/v1/injuries'),
    create: (data) => request('/api/v1/injuries', { method: 'POST', body: data }),
    update: (id, data) => request(`/api/v1/injuries/${id}`, { method: 'PATCH', body: data }),
    getTimeline: (id) => request(`/api/v1/injuries/${id}/timeline`),
    getEffects: (id) => request(`/api/v1/injuries/${id}/exercise-effects`),
    delete: (id) => request(`/api/v1/injuries/${id}`, { method: 'DELETE' })
  },
  healthProfile: {
    get: () => request('/api/v1/health-profile'),
    update: (data) => request('/api/v1/health-profile', { method: 'PUT', body: data })
  },

  // 3. Plans, Programs & Generator
  plans: {
    list: () => request('/api/v1/plans'),
    get: (id) => request(`/api/v1/plans/${id}`),
    create: (data) => request('/api/v1/plans', { method: 'POST', body: data }),
    update: (id, data) => request(`/api/v1/plans/${id}`, { method: 'PUT', body: data }),
    delete: (id) => request(`/api/v1/plans/${id}`, { method: 'DELETE' }),
    timebox: (data) => request('/api/v1/plans/timebox', { method: 'POST', body: data })
  },
  programs: {
    list: () => request('/api/v1/programs'),
    get: (id) => request(`/api/v1/programs/${id}`),
    enroll: (id) => request(`/api/v1/programs/${id}/enroll`, { method: 'POST' }),
    getUserPrograms: () => request('/api/v1/user-programs'),
    updateUserProgram: (id, data) =>
      request(`/api/v1/user-programs/${id}`, { method: 'PATCH', body: data })
  },

  // 4. Live Sessions, History & Records
  sessions: {
    getToday: () => request('/api/v1/sessions/today'),
    list: (limit = 50) => request(`/api/v1/sessions?limit=${limit}`),
    get: (id) => request(`/api/v1/sessions/${id}`),
    create: (data) => request('/api/v1/sessions', { method: 'POST', body: data }),
    logSet: (sessionId, setData, idempotencyKey) =>
      request(`/api/v1/sessions/${sessionId}/sets`, {
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
        body: setData
      }),
    finish: (sessionId, data) =>
      request(`/api/v1/sessions/${sessionId}/finish`, { method: 'POST', body: data }),
    delete: (id) => request(`/api/v1/sessions/${id}`, { method: 'DELETE' }),
    getRecords: () => request('/api/v1/records')
  },

  // 5. Physio Rehab & Return Stages
  rehab: {
    getActivePlan: () => request('/api/v1/rehab/plans/active'),
    getCatalog: () => request('/api/v1/rehab/protocols'),
    enroll: (protocolId) =>
      request('/api/v1/rehab/plans', { method: 'POST', body: { protocolId } }),
    logSession: (planId, data, clientId) =>
      request(`/api/v1/rehab/plans/${planId}/log`, {
        method: 'POST',
        headers: clientId ? { 'Idempotency-Key': `rehab-log-${clientId}` } : {},
        body: data
      }),
    recordFlareUp: (planId, data) =>
      request(`/api/v1/rehab/plans/${planId}/flare-up`, { method: 'POST', body: data }),
    advancePhase: (planId, data) =>
      request(`/api/v1/rehab/plans/${planId}/advance`, { method: 'POST', body: data }),
    getReturnStages: () => request('/api/v1/return-stages'),
    updateReturnStage: (stageId, data) =>
      request(`/api/v1/return-stages/${stageId}`, { method: 'PATCH', body: data }),
    generatePhysioReport: (data) =>
      request('/api/v1/reports/physio', { method: 'POST', body: data })
  },

  // 6. Progress Photos Studio
  photos: {
    list: () => request('/api/v1/photos'),
    getSignedUrl: (id) => request(`/api/v1/photos/${id}/url`),
    requestUploadUrl: (data) =>
      request('/api/v1/photos/upload-url', { method: 'POST', body: data }),
    completeUpload: (id) => request(`/api/v1/photos/${id}/complete`, { method: 'POST' }),
    delete: (id) => request(`/api/v1/photos/${id}`, { method: 'DELETE' })
  },

  // 7. Settings, Reminders, Data Export & Deletion
  settings: {
    getReminders: () => request('/api/v1/reminders'),
    updateReminders: (data) => request('/api/v1/reminders', { method: 'PUT', body: data }),
    requestExport: () => request('/api/v1/me/export', { method: 'POST' }),
    getJob: (jobId) => request(`/api/v1/jobs/${jobId}`),
    requestDeletion: (reason) => request('/api/v1/me', { method: 'DELETE', body: { reason } }),
    cancelDeletion: () => request('/api/v1/me/deletion/cancel', { method: 'POST' })
  }
};

export default privateApi;
