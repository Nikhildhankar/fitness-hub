const THEME_STORAGE_KEY = 'fh_theme';
const VALID_THEMES = new Set(['light', 'dark', 'system']);

export function getStoredTheme() {
  try {
    if (typeof localStorage === 'undefined') return 'system';
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.has(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function resolveIsDark(mode) {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function applyTheme(mode) {
  const normalized = VALID_THEMES.has(mode) ? mode : 'system';
  const isDark = resolveIsDark(normalized);

  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage quota / privacy-mode errors
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('fh-theme-updated', { detail: normalized }));
  }

  return normalized;
}

export function initThemeListener() {
  applyTheme(getStoredTheme());

  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (getStoredTheme() === 'system') {
      applyTheme('system');
    }
  };

  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }
  return () => {};
}
