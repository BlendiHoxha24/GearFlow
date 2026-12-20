# GearFlow

Equipment rental platform. npm workspaces monorepo:
- `apps/web`: React 19 + Vite 8 + Tailwind 4 + React Router 8.
- `apps/api`: NestJS 12 (ESM) + Prisma 7.10 (driver adapter `@prisma/adapter-pg`) + PostgreSQL.

Live demo: Netlify (`geerflow.netlify.app`) proxies `/api` and `/uploads` to Render (`gearflow-y6tp.onrender.com`, Oregon), and the database is Neon (Frankfurt). See `docs/DEPLOYMENT.md`.

## Commands (repository root)
- `npm run dev`: API on :3000 and web on :5173 (Vite proxies `/api` and `/uploads`).
- `npm run lint`, `npm run typecheck`, `npm test` (both apps), `npm run test:e2e -w @gearflow/api`, `npm run build`.
- `npm run db:migrate:deploy`, `db:seed` (idempotent demo data), `db:seed:reset` (removes demo data only).
- Never run `db:migrate:reset` or `prisma migrate dev` against a shared database. The local DB holds the user's own records.

## Structure
- API modules in `apps/api/src/modules/*`: auth, products, categories, bookings, payments (PayPal Sandbox + development-only test payments), orders, delivery, geocoding, dashboard, storage, health.
- The Prisma client is generated into `apps/api/src/generated/prisma` (git-ignored). Import it from `../../generated/prisma/client.js`.
- `apps/api/prisma/seed.ts` and `seed-data/`: demo data, recognisable by SKU prefix `GF-DEMO-` and emails `@demo.example.com`.
- Web: pages in `apps/web/src/pages`, feature folders (`catalog`, `bookings`, `orders`, `cart`, `payments`, `dashboard`, `admin`), shared UI in `components/ui`.

## Conventions
- **Money:** `DECIMAL(12,2)`, always computed on the server (`calculateBookingTotals`). The client never sends prices.
- **Dates:** booking dates are date-only strings (`YYYY-MM-DD`). "Today" comes from `APP_TIMEZONE`.
- **Validation:** strict DTOs (unknown fields are rejected), errors returned as `{ errors: { field: [msg] } }` with dot paths for nested fields. Class-validator decorators run bottom-up.
- **Access:** routes are protected by default (`@Public()` opts out). Admin routes use `@Roles(Role.ADMIN)`. Other users' records return 404, not 403.
- **Sessions:** HTTP-only cookie `gf_session` (path `/api`). The user is reloaded on every request, and logout revokes the `jti`.
- **Web data fetching:** `useApiQuery(key, fetcher)` (aborts stale requests, no cache) and `apiRequest`. GET requests are retried on proxy 502/503/504 (cold starts).
- **Style:** Prettier with single quotes, trailing commas, LF. Web files have no semicolons; API files do. Don't run Prettier over whole existing files (it reformats unrelated lines).
- **Commits:** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't push without the user's go-ahead: a push to `main` deploys to Render and Netlify.

## Traps
- **Database time zone:** Prisma's pg adapter ignores the session time zone, so on a database that is not set to UTC (the local one) raw SQL shows timestamps shifted by the offset. The app itself reads them back correctly. Changing the zone would shift existing rows.
- **Locks:** anything that changes a booking first locks its row (`lockBooking`), then its product. Payments take the same booking lock.
- **Windows and Git Bash:** shell escaping strips backslashes in `node -e`, so write scripts to files. Set `MSYS_NO_PATHCONV=1` for `/c`-style arguments.
- **Installing dependencies:** `npm install -w <ws> <pkg>` crashes. Edit `package.json` and run `npm install` at the root.
- **Web tests:** Vitest globals with a realpath `test.root` (drive-letter casing). The Leaflet map is mocked in page tests.
- **Prisma 7:** the CLI reads `apps/api/prisma.config.ts`, where `DATABASE_URL` is optional (generate needs no DB). Migrations are hand-checked with `prisma migrate diff --from-config-datasource`.
- **`npm audit`:** it reports `effect` through the Prisma CLI (dev tooling only). Don't downgrade Prisma to silence it.
- **Node 24.15.0 on Windows:** it crashes at random in the API end-to-end tests (`Worker exited unexpectedly`, exit code 0xC0000409; nodejs/node#63620). 11 of 100 runs failed, against 0 of 100 on 24.14.1 and 24.24.0. Use 24.16 or later.
- **Database checks:** `products`, `bookings` and `payments` have CHECK constraints (amounts, dates, total = rate × days × quantity). Change them in a migration if the price rule changes. Prisma's schema can't show them.
- **Content-Security-Policy:** it is in `netlify.toml`. The Vite dev server doesn't apply it, so a new outside address works locally and fails live until it is added there.
- **Deploy order:** Render and Netlify deploy separately, and either can lag or fail. Keep API responses compatible with the web version already live: add an endpoint or field, don't change an existing one.
- **Free tier:** Render sleeps when idle, so the first request after a pause is slow. Render (Oregon) and Neon (Frankfurt) are far apart, so every query round trip costs about 140 ms in production.
