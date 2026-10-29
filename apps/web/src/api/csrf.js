/**
 * Global CSRF Interceptor for fetch (SECURITY S-17)
 * Ensures every state-changing request (POST, PUT, PATCH, DELETE) automatically
 * includes the session-bound X-CSRF-Token header from cookie or localStorage.
 */

export function getCsrfToken() {
  try {
    if (typeof document !== 'undefined') {
      const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('fh_csrf_token') || null;
    }
    return null;
  } catch {
    return null;
  }
}

export function setupFetchCsrfInterceptor() {
  if (typeof window === 'undefined' || !window.fetch) return;
  if (window.__fh_csrf_interceptor_installed) return;
  window.__fh_csrf_interceptor_installed = true;

  const originalFetch = window.fetch;

  window.fetch = function (resource, init = {}) {
    const isRequestInstance = typeof Request !== 'undefined' && resource instanceof Request;
    const method = (init.method || (isRequestInstance ? resource.method : 'GET') || 'GET').toUpperCase();
    const isStateChanging = !['GET', 'HEAD', 'OPTIONS'].includes(method);

    if (isStateChanging) {
      const token = getCsrfToken();
      if (token) {
        if (isRequestInstance && !init.headers) {
          try {
            if (!resource.headers.has('X-CSRF-Token')) {
              resource.headers.set('X-CSRF-Token', token);
            }
          } catch {
            init.headers = new Headers(resource.headers);
            init.headers.set('X-CSRF-Token', token);
          }
        } else {
          init.headers = init.headers || {};
          if (init.headers instanceof Headers) {
            if (!init.headers.has('X-CSRF-Token')) {
              init.headers.set('X-CSRF-Token', token);
            }
          } else if (Array.isArray(init.headers)) {
            const hasCsrf = init.headers.some(([k]) => k.toLowerCase() === 'x-csrf-token');
            if (!hasCsrf) {
              init.headers.push(['X-CSRF-Token', token]);
            }
          } else {
            if (!init.headers['X-CSRF-Token'] && !init.headers['x-csrf-token']) {
              init.headers['X-CSRF-Token'] = token;
            }
          }
        }
      }
    }

    return originalFetch.call(this, resource, init);
  };
}
