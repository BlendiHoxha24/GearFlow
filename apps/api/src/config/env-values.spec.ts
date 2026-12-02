import { cleanEnvValue, defaultNodeEnv } from './env-values.js';
import { validateEnv } from './env.validation.js';

const URL = 'postgresql://user:pw@ep-cool-name-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require';
const SECRET = 'k3J9xQ2mV8pL5rT1wZ7nB4cF6hD0sG9aE2uY8iO3qW5';

describe('cleanEnvValue', () => {
  it.each([
    [URL, URL],
    [`  ${URL}\n`, URL],
    [`"${URL}"`, URL],
    [`'${URL}'`, URL],
    [`DATABASE_URL=${URL}`, URL],
    [`DATABASE_URL="${URL}"`, URL],
    [`psql '${URL}'`, URL],
  ])('turns %j into the plain URL', (raw, expected) => {
    expect(cleanEnvValue('DATABASE_URL', raw)).toBe(expected);
  });

  it('leaves values without wrapping untouched (including inner quotes)', () => {
    expect(cleanEnvValue('JWT_SECRET', SECRET)).toBe(SECRET);
    expect(cleanEnvValue('X', `ab"cd'ef`)).toBe(`ab"cd'ef`);
    expect(cleanEnvValue('X', undefined)).toBeUndefined();
  });

  it('only extracts URLs from psql snippets for DATABASE_URL', () => {
    expect(cleanEnvValue('OTHER', `psql '${URL}'`)).toBe(`psql '${URL}'`);
  });
});

describe('defaultNodeEnv', () => {
  it('defaults to production on Render only', () => {
    expect(defaultNodeEnv({ RENDER: 'true' })).toBe('production');
    expect(defaultNodeEnv({})).toBeUndefined();
    expect(defaultNodeEnv({ RENDER: 'true', NODE_ENV: 'development' })).toBe('development');
  });
});

describe('validateEnv with values pasted into a hosting dashboard', () => {
  it('accepts quoted values and a pasted KEY= prefix', () => {
    const env = validateEnv({ DATABASE_URL: `"${URL}"`, JWT_SECRET: `JWT_SECRET='${SECRET}'` });
    expect(env.DATABASE_URL).toBe(URL);
    expect(env.JWT_SECRET).toBe(SECRET);
  });

  it('runs as production on Render when NODE_ENV is missing, without enabling test payments', () => {
    const env = validateEnv({ DATABASE_URL: URL, JWT_SECRET: SECRET, RENDER: 'true' });
    expect(env.NODE_ENV).toBe('production');
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.DEMO_PAYMENTS_ENABLED).toBe(false);
  });

  it('names every missing variable and where to set it on Render', () => {
    expect(() => validateEnv({ RENDER: 'true' })).toThrow(
      /DATABASE_URL is required[\s\S]*JWT_SECRET is required[\s\S]*Render dashboard \(your API service → Environment\)/,
    );
  });

  it('points to apps/api/.env elsewhere', () => {
    expect(() => validateEnv({})).toThrow(/apps\/api\/\.env/);
  });
});
