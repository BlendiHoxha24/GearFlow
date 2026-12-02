import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// `prisma generate` (run on `npm install`) needs no database, so DATABASE_URL is
// optional here. Commands that connect (migrate, studio) report a clear error
// when it is missing.
const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Demo data (`npm run db:seed`). Only adds records marked as demo data; see prisma/seed.ts.
    seed: 'tsx prisma/seed.ts',
  },
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
});
