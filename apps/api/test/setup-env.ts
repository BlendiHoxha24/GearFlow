import { randomBytes } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Runs before any e2e test file is imported. AppModule validates the environment
 * as soon as it is imported, so the values must exist here, not in beforeAll.
 *
 * Values set on process.env take precedence over apps/api/.env, which keeps the
 * suite hermetic: it never uses a developer's real database, secrets, PayPal
 * credentials or upload folder.
 */
Object.assign(process.env, {
  NODE_ENV: 'test',
  // Placeholder credentials: the API starts without connecting to a database.
  DATABASE_URL: 'postgresql://USER:PASSWORD@localhost:5432/DATABASE?schema=public',
  JWT_SECRET: randomBytes(48).toString('base64url'),
  PAYPAL_CLIENT_ID: '',
  PAYPAL_CLIENT_SECRET: '',
  UPLOAD_DIR: mkdtempSync(join(tmpdir(), 'gearflow-e2e-uploads-')),
  APP_TIMEZONE: 'UTC',
  CORS_ORIGINS: 'http://localhost:5173',
});
