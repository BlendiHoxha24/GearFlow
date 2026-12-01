import {
  safeRedirectPath,
  validateEmail,
  validateNewPassword,
  validatePhone,
  validateRequired,
} from './validation'

describe('validateEmail', () => {
  it('requires a value', () => {
    expect(validateEmail('  ')).toBe('Email is required')
  })

  it('rejects malformed addresses', () => {
    expect(validateEmail('ada@')).toBe('Enter a valid email address')
    expect(validateEmail('ada example.com')).toBe('Enter a valid email address')
  })

  it('accepts valid addresses (with surrounding whitespace)', () => {
    expect(validateEmail(' ada@example.com ')).toBeUndefined()
  })
})

describe('validateNewPassword (mirrors the API rules)', () => {
  it.each([
    ['', 'Password is required'],
    ['abc1', 'Password must be at least 8 characters'],
    ['abcdefgh', 'Password must contain a number'],
    ['12345678', 'Password must contain a letter'],
    ['a1'.repeat(65), 'Password must be at most 128 characters'],
  ])('%j → %s', (password, message) => {
    expect(validateNewPassword(password)).toBe(message)
  })

  it('accepts a compliant password', () => {
    expect(validateNewPassword('analytical1')).toBeUndefined()
  })
})

describe('validateRequired / validatePhone', () => {
  it('validates required names', () => {
    expect(validateRequired(' ', 'First name')).toBe('First name is required')
    expect(validateRequired('x'.repeat(101), 'First name')).toBe('First name is too long')
    expect(validateRequired('Ada', 'First name')).toBeUndefined()
  })

  it('treats phone as optional but validates its format', () => {
    expect(validatePhone('')).toBeUndefined()
    expect(validatePhone('+49 30 1234567')).toBeUndefined()
    expect(validatePhone('call me')).toBe('Enter a valid phone number')
  })
})

describe('safeRedirectPath', () => {
  it('allows same-site paths', () => {
    expect(safeRedirectPath('/account?tab=profile')).toBe('/account?tab=profile')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 42, undefined])(
    'rejects %j',
    (value) => {
      expect(safeRedirectPath(value)).toBe('/account')
    },
  )
})
