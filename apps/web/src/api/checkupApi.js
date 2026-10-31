/**
 * Checkup API Client (apps/web/src/api/checkupApi.js)
 * High-level client for all user checkups (weekly check-ins, readiness ratings,
 * symptom & pain reviews) and system health diagnostics.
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

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  const data = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    error.code = data?.code || 'CHECKUP_API_ERROR';
    error.details = data?.details || null;
    throw error;
  }

  return data;
}

export const checkupApi = {
  /**
   * 1. Weekly User Check-In (PROG-01, Algorithm 5.4)
   * Weight, body measurements, energy rating, pain score, per-injury ratings, and private notes.
   */
  weekly: {
    // Get check-in history across all weeks
    list: () => request('/api/v1/check-ins'),

    // Get specific check-in for a given week start (YYYY-MM-DD)
    getByWeek: (weekStart) => request(`/api/v1/checkins/${weekStart}`),

    // Submit or update a weekly check-in
    submit: (weekStart, data) =>
      request(`/api/v1/checkins/${weekStart}`, {
        method: 'PUT',
        body: data
      })
  },

  /**
   * 2. Daily Readiness Checkup (Algorithm 5.4, OpenAPI PUT /readiness)
   * Fast daily recovery status (sleep 1-5, soreness 1-5, energy 1-5).
   */
  readiness: {
    // Submit daily readiness rating for date (YYYY-MM-DD) via PUT /api/v1/readiness
    submit: (data) =>
      request('/api/v1/readiness', {
        method: 'PUT',
        body: data
      })
  },

  /**
   * 3. Objective Progress Summary Checkup
   * Computes 7-day averages, consistency score, workout volume trends, and mindset mode filtering.
   */
  progress: {
    getSummary: () => request('/api/v1/progress/summary')
  },

  /**
   * 4. System Health & Infrastructure Diagnostics Checkup
   * Service liveness (/healthz), readiness (/readyz), and comprehensive system diagnostics (/checkup).
   */
  system: {
    // Basic liveness ping
    checkLiveness: () => request('/healthz'),

    // Service readiness probe
    checkReadiness: () => request('/readyz'),

    // Comprehensive system diagnostic checkup
    runDiagnosticCheckup: () => request('/api/v1/checkup')
  }
};

export default checkupApi;

