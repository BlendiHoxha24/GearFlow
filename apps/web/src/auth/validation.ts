/**
 * Client-side checks that mirror the API's DTO rules, for instant feedback.
 * The API remains the source of truth and validates every request again.
 */

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | undefined {
  const email = value.trim()
  if (!email) return 'Email is required'
  if (!EMAIL_PATTERN.test(email) || email.length > 320) {
    return 'Enter a valid email address'
  }
  return undefined
}

export const passwordRules = [
  {
    id: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (v: string) => v.length >= PASSWORD_MIN_LENGTH,
  },
  { id: 'letter', label: 'Contains a letter', test: (v: string) => /[A-Za-z]/.test(v) },
  { id: 'number', label: 'Contains a number', test: (v: string) => /\d/.test(v) },
] as const

export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Password is required'
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters`
  }
  if (!/[A-Za-z]/.test(value)) return 'Password must contain a letter'
  if (!/\d/.test(value)) return 'Password must contain a number'
  return undefined
}

export function validateRequired(value: string, label: string): string | undefined {
  if (!value.trim()) return `${label} is required`
  if (value.trim().length > 100) return `${label} is too long`
  return undefined
}

export function validatePhone(value: string): string | undefined {
  if (!value.trim()) return undefined
  return /^\+?[0-9 ()-]{6,32}$/.test(value.trim())
    ? undefined
    : 'Enter a valid phone number'
}

/** Only allows same-site relative paths as post-login redirects (prevents open redirects). */
export function safeRedirectPath(value: unknown, fallback = '/account'): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback
  }
  return value
}
