import 'dotenv/config';
import { defineConfig } from 'prisma/config';
import { cleanEnvValue } from './src/config/env-values.js';

// `prisma generate` (run on `npm install`) needs no database, so DATABASE_URL is
// optional here. Commands that connect (migrate, studio) report a clear error
// when it is missing. The value is cleaned like the API does (quotes, a pasted
// "DATABASE_URL=" prefix or Neon's psql snippet are tolerated).
const databaseUrl = cleanEnvValue('DATABASE_URL', process.env.DATABASE_URL) || undefined;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Demo data (`npm run db:seed`). Only adds records marked as demo data; see prisma/seed.ts.
    seed: 'tsx prisma/seed.ts',
  },
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
});
