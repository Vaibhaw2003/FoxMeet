const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

export function validateEmail(email) {
  if (!email?.trim()) return 'Email address is required.';
  if (!EMAIL_REGEX.test(email.trim())) return 'Enter a valid email address.';
  return '';
}

export function validateUsername(username) {
  if (!username?.trim()) return 'Username is required.';
  if (!USERNAME_REGEX.test(username.trim())) {
    return 'Username must be 3-24 characters (letters, numbers, underscores).';
  }
  return '';
}

export function validatePassword(password) {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Include at least 1 uppercase letter and 1 number.';
  }
  return '';
}

export function validateFullName(fullName) {
  if (!fullName?.trim()) return 'Full name is required.';
  if (fullName.trim().length < 2) return 'Full name must be at least 2 characters.';
  return '';
}

export function extractMeetingCode(input = '') {
  const trimmed = String(input).trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const segments = url.pathname.split('/').filter(Boolean);
      return segments[segments.length - 1] || '';
    }
  } catch {
    // Fallback to direct string parsing
  }
  const parts = trimmed.split('/').filter(Boolean);
  return parts[parts.length - 1] || trimmed;
}
