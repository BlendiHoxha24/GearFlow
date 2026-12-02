/**
 * Database release step, run on every deploy (Render build command):
 *
 *   1. prisma migrate deploy: applies pending committed migrations only. It never
 *      resets, drops or rewrites data (unlike `migrate dev` / `migrate reset`).
 *   2. demo data seed: idempotent; skipped in production unless
 *      SEED_ALLOW_PRODUCTION=true. It only adds records marked as demo data.
 *
 *   npm run db:release -w @gearflow/api
 */
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { cleanEnvValue } from '../src/config/env-values.js';

function fail(message: string): never {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const url = cleanEnvValue('DATABASE_URL', process.env.DATABASE_URL);
if (!url) {
  fail(
    process.env.RENDER === 'true'
      ? 'DATABASE_URL is not set for this build. In Render, open the API service → Environment, add DATABASE_URL (your Neon connection string) and redeploy.'
      : 'DATABASE_URL is not set. Configure it in apps/api/.env or in your environment.',
  );
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  fail('DATABASE_URL must be a PostgreSQL connection string starting with postgresql:// (paste only the URL).');
}

function run(label: string, command: string, args: string[]): void {
  console.log(`\n▶ ${label}`);
  const result = spawnSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) fail(`${label} failed (exit code ${result.status ?? 'unknown'}).`);
}

run('Applying database migrations (prisma migrate deploy)', 'npx', ['prisma', 'migrate', 'deploy']);
run('Adding demo data if enabled', 'npx', ['tsx', 'prisma/seed.ts']);
console.log('\n✔ Database is ready.');
