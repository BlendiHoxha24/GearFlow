import { hasPlaceholderCredentials, validateEnv } from './env.validation.js';

const VALID_URL = 'postgresql://app:secret@localhost:5432/app_db?schema=public';
const VALID_SECRET = 'k3J9xQ2mV8pL5nR7tY1wZ4cB6dF0gH2jK8sA3eU5iO7';
const base = { DATABASE_URL: VALID_URL, JWT_SECRET: VALID_SECRET };

describe('validateEnv', () => {
  it('applies defaults', () => {
    expect(validateEnv(base)).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      CORS_ORIGINS: ['http://localhost:5173'],
      DATABASE_URL: VALID_URL,
      DATABASE_POOL_MAX: 10,
      JWT_SECRET: VALID_SECRET,
      JWT_EXPIRES_IN_SECONDS: 86400,
      COOKIE_SECURE: false,
      UPLOAD_DIR: 'uploads',
      APP_TIMEZONE: 'UTC',
      PAYPAL_CLIENT_ID: '',
      PAYPAL_CLIENT_SECRET: '',
      PAYPAL_BASE_URL: 'https://api-m.sandbox.paypal.com',
      TRUST_PROXY: 0,
      // NODE_ENV was not set explicitly, so test payments stay off.
      DEMO_PAYMENTS_ENABLED: false,
      GEOCODING_ENABLED: true,
      GEOCODING_URL: 'https://nominatim.openstreetmap.org',
      GEOCODING_USER_AGENT: 'GearFlow/0.1 (self-hosted equipment rental app)',
      GEOCODING_EMAIL: '',
      GEOCODING_COUNTRY_CODES: [],
    });
  });

  describe('geocoding', () => {
    it('accepts a custom provider, contact and country filter', () => {
      const env = validateEnv({
        ...base,
        GEOCODING_URL: 'https://geocoder.example.org/',
        GEOCODING_EMAIL: 'ops@example.org',
        GEOCODING_COUNTRY_CODES: 'DE, at',
        GEOCODING_ENABLED: 'false',
      });
      expect(env).toMatchObject({
        GEOCODING_URL: 'https://geocoder.example.org',
        GEOCODING_EMAIL: 'ops@example.org',
        GEOCODING_COUNTRY_CODES: ['de', 'at'],
        GEOCODING_ENABLED: false,
      });
    });

    it.each([
      [{ GEOCODING_URL: 'http://geocoder.example.org' }, /GEOCODING_URL must use https/],
      [{ GEOCODING_URL: 'not a url' }, /GEOCODING_URL must be a valid URL/],
      [{ GEOCODING_EMAIL: 'nope' }, /GEOCODING_EMAIL/],
      [{ GEOCODING_COUNTRY_CODES: 'germany' }, /GEOCODING_COUNTRY_CODES/],
      [{ GEOCODING_ENABLED: 'yes' }, /GEOCODING_ENABLED/],
    ])('rejects invalid settings %o', (overrides, message) => {
      expect(() => validateEnv({ ...base, ...overrides })).toThrow(message);
    });

    it('allows plain http only for a local provider', () => {
      expect(validateEnv({ ...base, GEOCODING_URL: 'http://localhost:8080' }).GEOCODING_URL).toBe('http://localhost:8080');
    });
  });

  describe('test payments (DEMO_PAYMENTS_ENABLED)', () => {
    const production = { ...base, NODE_ENV: 'production', COOKIE_SECURE: 'true' };

    it('are enabled only when NODE_ENV is explicitly development', () => {
      expect(validateEnv({ ...base, NODE_ENV: 'development' }).DEMO_PAYMENTS_ENABLED).toBe(true);
      expect(validateEnv({ ...base, NODE_ENV: 'test' }).DEMO_PAYMENTS_ENABLED).toBe(false);
      expect(validateEnv(production).DEMO_PAYMENTS_ENABLED).toBe(false);
      // An unset NODE_ENV defaults to development for everything else, but not for this.
      expect(validateEnv(base).NODE_ENV).toBe('development');
      expect(validateEnv(base).DEMO_PAYMENTS_ENABLED).toBe(false);
    });

    it('cannot be switched on in production by any variable', () => {
      const attempts = {
        DEMO_PAYMENTS_ENABLED: 'true',
        DEMO_PAYMENTS: 'true',
        ENABLE_DEMO_PAYMENTS: '1',
        PAYMENTS_MODE: 'demo',
      };
      expect(validateEnv({ ...production, ...attempts }).DEMO_PAYMENTS_ENABLED).toBe(false);
      expect(validateEnv({ ...base, ...attempts }).DEMO_PAYMENTS_ENABLED).toBe(false);
    });
  });

  it('rejects a missing or non-PostgreSQL DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: VALID_SECRET })).toThrow(
      /DATABASE_URL is required/,
    );
    expect(() => validateEnv({ ...base, DATABASE_URL: 'mysql://x' })).toThrow(
      /PostgreSQL connection string/,
    );
  });

  it('rejects an invalid pool size', () => {
    expect(() => validateEnv({ ...base, DATABASE_POOL_MAX: '0' })).toThrow(
      /DATABASE_POOL_MAX/,
    );
  });

  describe('JWT_SECRET', () => {
    it('is required', () => {
      expect(() => validateEnv({ DATABASE_URL: VALID_URL })).toThrow(
        /JWT_SECRET is required/,
      );
    });

    it('must be long enough', () => {
      expect(() => validateEnv({ ...base, JWT_SECRET: 'too-short' })).toThrow(
        /at least 32 characters/,
      );
    });

    it('rejects placeholder values', () => {
      expect(() =>
        validateEnv({ ...base, JWT_SECRET: 'change-me-change-me-change-me-123456' }),
      ).toThrow(/placeholder/);
    });
  });

  it('validates the session lifetime', () => {
    expect(() =>
      validateEnv({ ...base, JWT_EXPIRES_IN_SECONDS: '10' }),
    ).toThrow(/JWT_EXPIRES_IN_SECONDS/);
  });

  describe('COOKIE_SECURE', () => {
    it('defaults to true in production', () => {
      expect(validateEnv({ ...base, NODE_ENV: 'production' }).COOKIE_SECURE).toBe(
        true,
      );
    });

    it('cannot be disabled in production', () => {
      expect(() =>
        validateEnv({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' }),
      ).toThrow(/COOKIE_SECURE must be true in production/);
    });

    it('rejects non-boolean values', () => {
      expect(() => validateEnv({ ...base, COOKIE_SECURE: 'yes' })).toThrow(
        /COOKIE_SECURE must be/,
      );
    });
  });

  it('validates APP_TIMEZONE', () => {
    expect(validateEnv({ ...base, APP_TIMEZONE: 'Europe/Berlin' }).APP_TIMEZONE).toBe('Europe/Berlin');
    expect(() => validateEnv({ ...base, APP_TIMEZONE: 'Mars/Base' })).toThrow(/APP_TIMEZONE/);
  });

  describe('PayPal', () => {
    it('requires client id and secret together', () => {
      expect(() => validateEnv({ ...base, PAYPAL_CLIENT_ID: 'abc' })).toThrow(/must be set together/);
      expect(
        validateEnv({ ...base, PAYPAL_CLIENT_ID: 'abc', PAYPAL_CLIENT_SECRET: 'def' }).PAYPAL_CLIENT_ID,
      ).toBe('abc');
    });

    it('only accepts the Sandbox API', () => {
      expect(() => validateEnv({ ...base, PAYPAL_BASE_URL: 'https://api-m.paypal.com' })).toThrow(
        /live payments are not allowed/,
      );
      expect(() =>
        validateEnv({ ...base, PAYPAL_BASE_URL: 'http://api-m.sandbox.paypal.com' }),
      ).toThrow(/Sandbox/);
      expect(() =>
        validateEnv({ ...base, PAYPAL_BASE_URL: 'https://api-m.sandbox.paypal.com.evil.example' }),
      ).toThrow(/Sandbox/);
      expect(validateEnv({ ...base, PAYPAL_BASE_URL: 'https://api-m.sandbox.paypal.com/' }).PAYPAL_BASE_URL).toBe(
        'https://api-m.sandbox.paypal.com',
      );
    });
  });

  it('validates TRUST_PROXY', () => {
    expect(validateEnv({ ...base, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(() => validateEnv({ ...base, TRUST_PROXY: 'yes' })).toThrow(/TRUST_PROXY/);
  });

  it('rejects a wildcard CORS origin', () => {
    expect(() => validateEnv({ ...base, CORS_ORIGINS: '*' })).toThrow(
      /CORS_ORIGINS cannot be/,
    );
  });
});

describe('hasPlaceholderCredentials', () => {
  it('detects the .env.example placeholders', () => {
    expect(
      hasPlaceholderCredentials(
        'postgresql://USER:PASSWORD@localhost:5432/DATABASE?schema=public',
      ),
    ).toBe(true);
  });

  it('accepts real connection strings', () => {
    expect(hasPlaceholderCredentials(VALID_URL)).toBe(false);
  });
});
