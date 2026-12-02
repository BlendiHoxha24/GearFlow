import { cleanEnv, defaultNodeEnv } from './env-values.js';

export type NodeEnv = 'development' | 'production' | 'test';

export interface EnvironmentVariables {
  NODE_ENV: NodeEnv;
  PORT: number;
  CORS_ORIGINS: string[];
  DATABASE_URL: string;
  DATABASE_POOL_MAX: number;
  JWT_SECRET: string;
  JWT_EXPIRES_IN_SECONDS: number;
  COOKIE_SECURE: boolean;
  /** Directory for uploaded files (relative paths resolve from the API working directory). */
  UPLOAD_DIR: string;
  /** IANA time zone that defines "today" for bookings, e.g. Europe/Berlin. */
  APP_TIMEZONE: string;
  /** PayPal REST app credentials (Sandbox). Payments are disabled when empty. */
  PAYPAL_CLIENT_ID: string;
  PAYPAL_CLIENT_SECRET: string;
  /** PayPal REST API base URL. Only Sandbox hosts are accepted. */
  PAYPAL_BASE_URL: string;
  /** Number of reverse proxies in front of the API (0 = none). Needed for correct client IPs. */
  TRUST_PROXY: number;
  /**
   * Simulated "test payments" (no PayPal, no money). Derived, never configurable:
   * true only when NODE_ENV is explicitly "development".
   */
  DEMO_PAYMENTS_ENABLED: boolean;
  /** Address search for delivery (Nominatim-compatible API). Off: manual entry only. */
  GEOCODING_ENABLED: boolean;
  GEOCODING_URL: string;
  /** Identifies this application to the geocoding provider (required by its usage policy). */
  GEOCODING_USER_AGENT: string;
  /** Optional contact address sent to the provider, as its usage policy recommends. */
  GEOCODING_EMAIL: string;
  /** Optional ISO 3166-1 alpha-2 codes that limit address search, e.g. ["de", "at"]. */
  GEOCODING_COUNTRY_CODES: string[];
}

export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
export const DEFAULT_GEOCODING_USER_AGENT = 'GearFlow/0.1 (self-hosted equipment rental app)';

export const PAYPAL_SANDBOX_URL = 'https://api-m.sandbox.paypal.com';
const PAYPAL_SANDBOX_HOSTS = ['api-m.sandbox.paypal.com', 'api.sandbox.paypal.com'];

const NODE_ENVS: readonly NodeEnv[] = ['development', 'production', 'test'];

/** Minimum JWT secret length (characters). 32+ random bytes are recommended. */
export const MIN_JWT_SECRET_LENGTH = 32;

const PLACEHOLDER_SECRET_PATTERN = /change[-_ ]?me|replace|placeholder|secret_here/i;

/**
 * Validates and normalises environment variables at startup.
 * Fails fast with a readable message when values are missing or invalid.
 */
export function validateEnv(
  rawConfig: Record<string, string | undefined>,
): EnvironmentVariables {
  const errors: string[] = [];
  // Tolerate quotes, a pasted KEY= prefix and stray whitespace from hosting dashboards.
  const config = cleanEnv(rawConfig);

  const nodeEnv = String(defaultNodeEnv(config) ?? 'development') as NodeEnv;
  if (!NODE_ENVS.includes(nodeEnv)) {
    errors.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}`);
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be an integer between 1 and 65535');
  }

  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (!databaseUrl) {
    errors.push('DATABASE_URL is required (see apps/api/.env.example)');
  } else if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    errors.push('DATABASE_URL must be a PostgreSQL connection string');
  }

  const poolMax = Number(config.DATABASE_POOL_MAX ?? 10);
  if (!Number.isInteger(poolMax) || poolMax < 1 || poolMax > 100) {
    errors.push('DATABASE_POOL_MAX must be an integer between 1 and 100');
  }

  const jwtSecret = String(config.JWT_SECRET ?? '').trim();
  if (!jwtSecret) {
    errors.push(
      'JWT_SECRET is required. Generate one with: ' +
        `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`,
    );
  } else if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    errors.push(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`,
    );
  } else if (PLACEHOLDER_SECRET_PATTERN.test(jwtSecret)) {
    errors.push('JWT_SECRET still contains a placeholder value');
  }

  const jwtExpiresIn = Number(config.JWT_EXPIRES_IN_SECONDS ?? 86400);
  if (
    !Number.isInteger(jwtExpiresIn) ||
    jwtExpiresIn < 60 ||
    jwtExpiresIn > 60 * 60 * 24 * 30
  ) {
    errors.push(
      'JWT_EXPIRES_IN_SECONDS must be an integer between 60 and 2592000 (30 days)',
    );
  }

  const cookieSecureRaw = config.COOKIE_SECURE?.trim().toLowerCase();
  let cookieSecure = nodeEnv === 'production';
  if (cookieSecureRaw) {
    if (cookieSecureRaw !== 'true' && cookieSecureRaw !== 'false') {
      errors.push('COOKIE_SECURE must be "true" or "false"');
    }
    cookieSecure = cookieSecureRaw === 'true';
  }
  if (nodeEnv === 'production' && !cookieSecure) {
    errors.push('COOKIE_SECURE must be true in production');
  }

  const corsOrigins = String(config.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.includes('*')) {
    errors.push(
      'CORS_ORIGINS cannot be "*" because the API sends credentials (cookies)',
    );
  }

  const uploadDir = String(config.UPLOAD_DIR ?? 'uploads').trim();
  if (!uploadDir) {
    errors.push('UPLOAD_DIR must not be empty');
  }

  const timeZone = String(config.APP_TIMEZONE ?? 'UTC').trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    errors.push(`APP_TIMEZONE "${timeZone}" is not a valid IANA time zone (e.g. Europe/Berlin)`);
  }

  const paypalClientId = String(config.PAYPAL_CLIENT_ID ?? '').trim();
  const paypalClientSecret = String(config.PAYPAL_CLIENT_SECRET ?? '').trim();
  if (Boolean(paypalClientId) !== Boolean(paypalClientSecret)) {
    errors.push('PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET must be set together');
  }
  const paypalBaseUrl = String(config.PAYPAL_BASE_URL ?? PAYPAL_SANDBOX_URL)
    .trim()
    .replace(/\/+$/, '');
  try {
    const url = new URL(paypalBaseUrl);
    if (url.protocol !== 'https:' || !PAYPAL_SANDBOX_HOSTS.includes(url.hostname)) {
      errors.push(
        `PAYPAL_BASE_URL must be the PayPal Sandbox API (${PAYPAL_SANDBOX_URL}); live payments are not allowed`,
      );
    }
  } catch {
    errors.push('PAYPAL_BASE_URL must be a valid URL');
  }

  const geocodingEnabledRaw = String(config.GEOCODING_ENABLED ?? 'true').trim();
  if (!['true', 'false'].includes(geocodingEnabledRaw)) {
    errors.push('GEOCODING_ENABLED must be "true" or "false"');
  }
  const geocodingUrl = String(config.GEOCODING_URL ?? NOMINATIM_URL)
    .trim()
    .replace(/\/+$/, '');
  try {
    const url = new URL(geocodingUrl);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
      errors.push('GEOCODING_URL must use https (http is only allowed for localhost)');
    }
  } catch {
    errors.push('GEOCODING_URL must be a valid URL');
  }
  const geocodingUserAgent = String(config.GEOCODING_USER_AGENT ?? DEFAULT_GEOCODING_USER_AGENT).trim();
  if (!geocodingUserAgent || geocodingUserAgent.length > 200) {
    errors.push('GEOCODING_USER_AGENT must be 1-200 characters');
  }
  const geocodingEmail = String(config.GEOCODING_EMAIL ?? '').trim();
  if (geocodingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(geocodingEmail)) {
    errors.push('GEOCODING_EMAIL must be a valid email address');
  }
  const geocodingCountryCodes = String(config.GEOCODING_COUNTRY_CODES ?? '')
    .split(',')
    .map((code) => code.trim().toLowerCase())
    .filter(Boolean);
  if (geocodingCountryCodes.some((code) => !/^[a-z]{2}$/.test(code))) {
    errors.push('GEOCODING_COUNTRY_CODES must be comma-separated two-letter country codes, e.g. de,at');
  }

  const trustProxy = Number(config.TRUST_PROXY ?? 0);
  if (!Number.isInteger(trustProxy) || trustProxy < 0 || trustProxy > 10) {
    errors.push('TRUST_PROXY must be the number of proxies in front of the API (0-10)');
  }

  if (errors.length > 0) {
    const where =
      config.RENDER === 'true'
        ? 'Set them in the Render dashboard (your API service → Environment), then redeploy.'
        : "Set them in apps/api/.env (see apps/api/.env.example) or in your host's environment settings.";
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}\n${where}`);
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    CORS_ORIGINS: corsOrigins,
    DATABASE_URL: databaseUrl,
    DATABASE_POOL_MAX: poolMax,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN_SECONDS: jwtExpiresIn,
    COOKIE_SECURE: cookieSecure,
    UPLOAD_DIR: uploadDir,
    APP_TIMEZONE: timeZone,
    PAYPAL_CLIENT_ID: paypalClientId,
    PAYPAL_CLIENT_SECRET: paypalClientSecret,
    PAYPAL_BASE_URL: paypalBaseUrl,
    TRUST_PROXY: trustProxy,
    DEMO_PAYMENTS_ENABLED: demoPaymentsEnabled(config.NODE_ENV),
    GEOCODING_ENABLED: geocodingEnabledRaw === 'true',
    GEOCODING_URL: geocodingUrl,
    GEOCODING_USER_AGENT: geocodingUserAgent,
    GEOCODING_EMAIL: geocodingEmail,
    GEOCODING_COUNTRY_CODES: geocodingCountryCodes,
  };
}

/**
 * Test payments are allowed only when NODE_ENV is explicitly set to "development".
 * An unset NODE_ENV (which otherwise defaults to development) does not count, so a
 * host that forgot to set NODE_ENV never offers them. No other variable can enable them.
 */
export function demoPaymentsEnabled(nodeEnv: string | undefined): boolean {
  return nodeEnv === 'development';
}

/** True when DATABASE_URL still contains the placeholder values from .env.example. */
export function hasPlaceholderCredentials(databaseUrl: string): boolean {
  try {
    const url = new URL(databaseUrl);
    return (
      url.username === 'USER' ||
      url.password === 'PASSWORD' ||
      url.pathname === '/DATABASE'
    );
  } catch {
    return false;
  }
}
