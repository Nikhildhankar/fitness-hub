/**
 * Unified Client-Side Auth Validation Schema & Helpers
 * Implements SECURITY S-13 (min 10 char passwords) and A3 (strict 18+ gate).
 */

export const MIN_PASSWORD_LENGTH = 10;
export const MIN_USER_AGE = 18;

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH;
}

export function calculateAge(dateStr) {
  if (!dateStr) return 0;
  const birthDate = new Date(dateStr);
  if (isNaN(birthDate.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function isAdult(dateStr) {
  return calculateAge(dateStr) >= MIN_USER_AGE;
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password || password.length === 0) {
    errors.password = 'Password is required.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSignupForm({ email, password, dob, consents = {} }) {
  const errors = {};
  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!isValidPassword(password)) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (!dob || !isAdult(dob)) {
    errors.dob = 'You must be at least 18 years old to use Fitness Hub.';
  }
  if (!consents.health_data) {
    errors.health_data = 'Health data consent is required to calculate safe exercises and rules.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
