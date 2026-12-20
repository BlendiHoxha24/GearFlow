/** Name of the HTTP-only cookie that carries the session JWT. */
export const AUTH_COOKIE_NAME = 'gf_session';

/** The cookie is only sent to API routes. */
export const AUTH_COOKIE_PATH = '/api';

export const JWT_ISSUER = 'gearflow-api';
export const JWT_AUDIENCE = 'gearflow';
export const JWT_ALGORITHM = 'HS256';

/** Rate limit for credential endpoints (per client IP). */
export const AUTH_RATE_LIMIT = { limit: 10, ttl: 60_000 };

/**
 * Second limit for sign-in, per account instead of per IP. It holds when attempts come
 * from many addresses, and when a proxy in front of the API hides the real ones.
 */
export const LOGIN_ACCOUNT_THROTTLER = 'account';
export const LOGIN_ACCOUNT_RATE_LIMIT = { limit: 10, ttl: 60_000 };
