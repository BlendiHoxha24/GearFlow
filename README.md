# GearFlow

**Equipment rental management, from catalogue to checkout.** GearFlow is a full-stack web application for rental businesses. Customers browse equipment, book it for a date range with live availability, and pay through PayPal (Sandbox). Admins manage the catalogue, move bookings through their lifecycle and follow revenue on an analytics dashboard.

It is a TypeScript monorepo: a **React** single-page app and a **NestJS** REST API backed by **PostgreSQL** through **Prisma**.

> **Status:** portfolio project. Every feature is backed by the real API and database, but it is not running in production. See [Limitations](#limitations).

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Getting started (Windows)](#getting-started-windows)
- [Environment variables](#environment-variables)
- [Database and migrations](#database-and-migrations)
- [Demo data](#demo-data)
- [PayPal Sandbox setup](#paypal-sandbox-setup)
- [Demo accounts](#demo-accounts)
- [API reference](#api-reference)
- [Scripts](#scripts)
- [Testing and quality](#testing-and-quality)
- [Security](#security)
- [Limitations](#limitations)

---

## Features

**For customers**
- **Equipment catalogue:** search by name, brand or model, filter by category and daily price, sort, and page through results. All filters live in the URL, so links can be shared.
- **Product pages:** photo gallery, specs, daily rate and refundable deposit.
- **Booking:** pick a date range and quantity, see live availability and a price estimate, then request the booking. The server recalculates the price and stores the daily rate at booking time.
- **My bookings:** history with status filters, booking details with a timeline, and self-service cancellation until the day before the rental starts.
- **PayPal checkout (Sandbox):** pay the rental total from the booking page, then get a receipt and see the payment in your payment history.
- **Account:** registration, sign-in and sign-out with secure HTTP-only cookie sessions.

**For admins** (`/admin`)
- **Dashboard:**
  - Revenue from completed payments, monthly revenue chart, bookings by status, recent bookings and most rented equipment.
  - All scoped to a date range (presets or custom), in the business time zone.
- **Bookings:**
  - Every booking with search and status tabs.
  - Move bookings through their lifecycle: confirm, mark as picked up, mark as returned, cancel.
  - Payment attempts are listed with their PayPal order and capture IDs.
- **Products:**
  - Create, edit and delete products.
  - Image upload with previews, cover selection and removal.
  - Active/inactive visibility.
- **Categories:** create, edit and delete categories. Deleting one is refused while it still has products.

**Platform**
- Responsive layouts for desktop, tablet and mobile.
- Loading, empty and error states on every data view.
- Branded 404 and error pages.
- Admin pages and the chart library are code-split, so customers never download them.

## Screenshots

These were captured from the running app. The pages shown don't need a database.

| Home | Sign in | Create account |
| --- | --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Sign-in page](docs/screenshots/login.png) | ![Registration page](docs/screenshots/register.png) |

Screenshots of the catalogue, booking flow, PayPal checkout and admin dashboard need a populated database. Add them to `docs/screenshots/` once you have [set up PostgreSQL](#database-and-migrations) and loaded the [demo data](#demo-data).

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8, Recharts 3, PayPal JS SDK (`@paypal/react-paypal-js`) |
| Backend | NestJS 12 (ESM), TypeScript, class-validator, Argon2, `@nestjs/jwt`, `@nestjs/throttler`, Helmet, Multer |
| Database | PostgreSQL 14+, Prisma ORM 7 (`@prisma/adapter-pg`) |
| Payments | PayPal REST API v2 (Orders), **Sandbox only** |
| Tooling | npm workspaces, Vitest, Testing Library, Supertest, oxlint, Prettier |

## Architecture

```
GearFlow/
├─ apps/
│  ├─ api/                     NestJS REST API (port 3000, routes under /api/v1)
│  │  ├─ prisma/               schema.prisma (+ migrations/ after the first migrate)
│  │  ├─ src/
│  │  │  ├─ config/            environment validation (fails fast on bad config)
│  │  │  ├─ common/            validation pipe, error filter, shared validators
│  │  │  ├─ database/          global PrismaService
│  │  │  └─ modules/
│  │  │     ├─ auth/           register/login/logout/me, JWT cookie guard, roles guard
│  │  │     ├─ users/          user lookups (password hash never leaves this layer)
│  │  │     ├─ categories/     category CRUD
│  │  │     ├─ products/       product CRUD, search/filter, image upload
│  │  │     ├─ storage/        local file storage with content-type detection
│  │  │     ├─ bookings/       availability, pricing, lifecycle rules
│  │  │     ├─ payments/       PayPal client, order/capture/cancel, payment history
│  │  │     ├─ dashboard/      admin analytics
│  │  │     └─ health/         GET /api/v1/health
│  │  └─ test/                 end-to-end tests (HTTP layer)
│  └─ web/                     React SPA (port 5173)
│     └─ src/
│        ├─ auth/  catalog/  bookings/  payments/  dashboard/  admin/   feature code
│        ├─ components/        layout and shared UI
│        ├─ pages/             one component per route
│        └─ routes/            ProtectedRoute / GuestRoute
├─ docs/screenshots/
└─ package.json                npm workspaces + root scripts
```

**Request flow.**
1. **Dev server:** in development, Vite serves the SPA on port 5173 and proxies `/api` and `/uploads` to the API on port 3000, so the browser sees a single origin and the session cookie stays first-party.
2. **Validation and auth:** every request passes Helmet, CORS, cookie parsing and strict DTO validation. A global guard requires a valid session unless a route is marked `@Public()`, and a roles guard enforces `@Roles(ADMIN)`.
3. **Business logic** lives in services, which talk to PostgreSQL through Prisma.

**Key design decisions**
- **Money:** amounts are `DECIMAL(12,2)` and are calculated with exact decimals on the server. Clients never send prices.
- **Availability:** booking creation and rescheduling run in a transaction that locks the product row (`SELECT … FOR UPDATE`), so two requests can't both take the last unit. Availability is checked per day.
- **Idempotent payments:** PayPal calls carry `PayPal-Request-Id` keys, and status updates are conditional (`WHERE status = 'PENDING'`). Retries and double clicks can't create or capture twice.
- **Server-decided permissions:** booking responses include what the current viewer may do (`cancel`, `pay`, status transitions), so the UI only offers valid actions.

## Getting started (Windows)

### Prerequisites

| Requirement | Notes |
| --- | --- |
| **Node.js 20.19+** (24 recommended) | https://nodejs.org (LTS installer). Check with `node -v`. |
| **PostgreSQL 14+** | See [Database and migrations](#database-and-migrations). |
| Git | https://git-scm.com |
| PayPal Developer account (optional) | Only for payments, see [PayPal Sandbox setup](#paypal-sandbox-setup). |

### 1. Install dependencies

```powershell
git clone <your-repository-url> GearFlow
cd GearFlow
npm install
```

`npm install` also generates the Prisma client.

### 2. Create the environment files

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

### 3. Generate a JWT secret

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Paste the output into `apps/api/.env` as `JWT_SECRET=…`.

### 4. Configure the database and apply the migrations

Follow [Database and migrations](#database-and-migrations), then:

```powershell
npm run db:migrate:deploy
npm run db:seed   # optional: demo catalogue, customers and bookings (see Demo data)
```

For a full first run against PostgreSQL and the PayPal Sandbox, follow the checklist in [docs/LOCAL_VERIFICATION.md](docs/LOCAL_VERIFICATION.md).

### 5. Start the apps

```powershell
npm run dev
```

| URL | What |
| --- | --- |
| http://localhost:5173 | Web app |
| http://localhost:3000/api/v1/health | API health (`checks.database.status` should be `up`) |

The API also starts without a database. The health check then reports the database as `down`, and data pages show a clear error state.

## Environment variables

### `apps/api/.env`

The API validates all variables at startup and stops with a readable message if any are invalid.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | | `development` | `development`, `production` or `test` |
| `PORT` | | `3000` | API port |
| `CORS_ORIGINS` | | `http://localhost:5173` | Comma-separated browser origins allowed to send cookies. `*` is refused |
| `DATABASE_URL` | **yes** | – | `postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public` (URL-encode special characters in the password) |
| `DATABASE_POOL_MAX` | | `10` | Maximum pooled PostgreSQL connections (1–100) |
| `JWT_SECRET` | **yes** | – | At least 32 random characters; placeholder values are rejected |
| `JWT_EXPIRES_IN_SECONDS` | | `86400` | Session lifetime (60 s – 30 days) |
| `COOKIE_SECURE` | | `true` in production | Send the session cookie over HTTPS only. Must be `true` in production |
| `UPLOAD_DIR` | | `uploads` | Product image directory (relative to `apps/api`) |
| `APP_TIMEZONE` | | `UTC` | IANA time zone that defines "today" for bookings and dashboard ranges (the example file uses `Europe/Berlin`) |
| `PAYPAL_CLIENT_ID` | for payments | empty | PayPal **Sandbox** REST app client ID |
| `PAYPAL_CLIENT_SECRET` | for payments | empty | PayPal **Sandbox** REST app secret (set both or neither) |
| `PAYPAL_BASE_URL` | | `https://api-m.sandbox.paypal.com` | Must be a PayPal Sandbox host; live URLs are refused |
| `TRUST_PROXY` | | `0` | Number of reverse proxies in front of the API, so rate limits see real client IPs |

### `apps/web/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | API base URL used by the browser. Keep the default in development |
| `API_PROXY_TARGET` | `http://localhost:3000` | Where the Vite dev and preview servers forward `/api` and `/uploads` |

`.env` files are git-ignored. Only the `.env.example` templates, which contain no secrets, are committed.

## Database and migrations

### Install PostgreSQL on Windows

1. Download the installer from https://www.postgresql.org/download/windows/ (the EDB installer).
2. Run it. Keep port **5432**, choose a password for the `postgres` superuser and remember it. pgAdmin is included.
3. Optional: add `C:\Program Files\PostgreSQL\<version>\bin` to your `PATH` so that `psql` works in any terminal.

### Create a database and user

Open **SQL Shell (psql)** from the Start menu, sign in as `postgres`, and run the commands below with your own names and password:

```sql
CREATE USER gearflow_app WITH PASSWORD 'choose-a-strong-password';
CREATE DATABASE gearflow OWNER gearflow_app;
```

Only if you'll change `schema.prisma` later: `npm run db:migrate` creates a temporary "shadow" database, so also run `ALTER USER gearflow_app CREATEDB;`.

Then set `DATABASE_URL` in `apps/api/.env`:

```env
DATABASE_URL=postgresql://gearflow_app:choose-a-strong-password@localhost:5432/gearflow?schema=public
```

### Migrations

| Command | When |
| --- | --- |
| `npm run db:migrate:deploy` | First setup, production and CI: applies the committed migrations (no shadow database needed) |
| `npm run db:migrate:status` | Show which migrations are applied |
| `npm run db:migrate -- --name <change>` | After editing `schema.prisma` in development: creates a new migration and applies it |
| `npm run db:studio` | Browse and edit data in Prisma Studio |

Migrations are committed in `apps/api/prisma/migrations/`: the initial schema, and an additive one that adds the `DEMO` payment provider for [test payments](#test-payments-development-only). The initial migration was checked with `prisma migrate deploy` and a drift check (`prisma migrate diff`) against PGlite, which is real PostgreSQL compiled to WebAssembly, not a native PostgreSQL server. Both migrations have since been applied with `prisma migrate deploy` to a local native PostgreSQL 17 server.

### Data model

`User` · `Category` · `Product` · `ProductImage` · `Booking` · `Payment` · `RevokedToken` (session IDs revoked by logout), with enums `Role`, `ProductStatus`, `BookingStatus`, `PaymentStatus` and `PaymentProvider`.

- **Keys and naming:** UUIDv7 primary keys, snake_case tables and columns.
- **Types:** `timestamptz` timestamps and `DECIMAL(12,2)` money with an EUR default.
- **Integrity:** unique emails, slugs, SKUs and PayPal order and capture IDs. Restrictive foreign keys mean a product with bookings can't be deleted.
- **Indexes** for search, availability lookups and dashboard ranges.

## Demo data

`npm run db:seed` fills the database with demo data, so the catalogue and the admin dashboard have something to show:

| Data | What is created |
| --- | --- |
| Categories | 10: cameras, lenses, lighting, audio & PA, drones, power tools, ladders & access, garden, camping, events |
| Products | 47 rental products with name, brand and model, description with a specifications list, daily rate in EUR, deposit, stock quantity and one photo each |
| Customers | 12 customer accounts on `@demo.example.com`, a domain reserved for examples |
| Bookings | About 150, spread over the past 12 months and the coming weeks, in every status |
| Payments | Demo payment records for paid bookings, plus a few failed, abandoned and refunded attempts |

```powershell
npm run db:migrate:deploy   # the tables must exist first
npm run db:seed
```

### Safe to run again

- **Records:** existing records are never updated or deleted. Anything already there is skipped, so running the seed again adds nothing.
- **Bookings:** they use fixed IDs and are added in one transaction. If they're already present, the seed skips them.
- **Your own data:** if a product of yours already uses a demo product's slug, that demo product is skipped and reported.
- **Business rules:** bookings follow the app's own rules. Totals are daily rate × days × quantity, the daily rate is copied from the product, and statuses match the dates (past rentals are completed or cancelled, current ones active, future ones pending, confirmed or cancelled). Stock is never overbooked, including your own existing bookings.
- **Payments are records only:** no payment provider is contacted. Provider IDs start with `DEMO-`, so they can't be mistaken for PayPal IDs. No pending payments are created, because the app would try to look those up at PayPal. Revenue on the dashboard counts the demo payments.
- **Production:** the seed refuses to run when `NODE_ENV=production` unless you set `SEED_ALLOW_PRODUCTION=true`.

### Signing in as a demo customer

Demo customers have **no password** by default, so nobody can sign in with them. To enable sign-in, set a password of your choice (8–128 characters) for the run that creates them:

```powershell
$env:SEED_DEMO_PASSWORD = '<choose a password>'; npm run db:seed; Remove-Item Env:SEED_DEMO_PASSWORD
```

The password is hashed with Argon2id like any other password and never printed. It only applies to customers created by that run. To change it later, reset the demo data and seed again. Sign in with, for example, `anna.schmidt@demo.example.com`. The seed never creates admin accounts; see [Demo accounts](#demo-accounts).

### Removing the demo data

```powershell
npm run db:seed:reset
```

This removes only records marked as demo data, in one transaction:
- demo customers (`@demo.example.com`), their bookings and those bookings' payments;
- products whose SKU starts with `GF-DEMO-`, with their images;
- demo categories that are still exactly as seeded and now empty.

Everything else stays:
- **Your accounts and records:** never touched.
- **Demo products booked by real customers:** kept, because their bookings need them.
- **Demo categories you edited or still use:** kept.

The command reports what it kept. Run `npm run db:seed` again for a fresh set.

To wipe the **whole** local database instead, including your own accounts, use `npm run db:migrate:reset`. It asks for confirmation, and you'll need to register again.

### Images

Product photos are freely licensed images from Wikimedia Commons, loaded from Wikimedia's servers, so they need an internet connection. Some show a closely related model or a generic item of the same type, and their alt text says what is actually shown. Authors and licences are listed in [docs/IMAGE_CREDITS.md](docs/IMAGE_CREDITS.md). Admins can replace any photo by uploading their own.

## PayPal Sandbox setup

GearFlow only talks to the **PayPal Sandbox**. No real money is involved, and the API refuses to start with a live PayPal URL.

1. Sign in at https://developer.paypal.com with a PayPal account. A free personal account works.
2. Open **Apps & Credentials** and make sure the **Sandbox** toggle is selected.
3. Use the *Default Application* or click **Create App** (type *Merchant*). Copy the **Client ID** and **Secret**.
4. Put them in `apps/api/.env` and restart the API:
   ```env
   PAYPAL_CLIENT_ID=<sandbox client id>
   PAYPAL_CLIENT_SECRET=<sandbox secret>
   PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com
   ```
5. Under **Testing Tools → Sandbox Accounts**, note the email and password of the **Personal** (buyer) test account. Use it in the PayPal popup at checkout, never your real PayPal login.

**Flow:**
- Booking details → **PayPal** button.
- The server creates the order from the booking total stored in the database.
- The customer approves it in the PayPal popup.
- The server re-verifies the order with PayPal (amount, currency, booking, status) before capturing exactly once.
- A paid pending booking is confirmed automatically.

Without credentials the app still runs, and booking pages explain that online payment is unavailable.

### Test payments (development only)

When the API runs with `NODE_ENV=development`, booking pages also offer a **"TEST PAYMENT – NO REAL MONEY"** option. It simulates a successful payment without PayPal, so you can try the full booking flow without any credentials.

- **Same rules as a real payment:**
  - Only the booking's owner can pay.
  - The booking must still be payable: not cancelled, not started, not already paid.
  - The amount comes from the database.
  - A paid pending booking is confirmed automatically, through the same code path as a PayPal capture.
- **Never contacts PayPal.** The payment is stored with provider `DEMO` and no PayPal IDs.
- **Clearly labelled:** the booking page, receipt, success page, payment history, admin booking lists and dashboard all mark it "TEST PAYMENT – NO REAL MONEY".
- **Not revenue:** dashboard revenue excludes test payments and shows them separately.
- **Disabled everywhere else:**
  - The API enables test payments only when `NODE_ENV` is explicitly `development`. Production, `test` and an unset `NODE_ENV` all disable them.
  - No variable or request can turn them on.
  - When disabled, the endpoint answers 404 and the option isn't shown.

Test payments need the `DEMO` payment provider from the second migration, so run `npm run db:migrate:deploy` after updating.

## Demo accounts

There are no built-in admin accounts. The [demo data](#demo-data) adds customers, who can only sign in if you set `SEED_DEMO_PASSWORD`. Create your own accounts:

1. **Customer:** register at http://localhost:5173/register.
2. **Admin:** register a second account, then promote it. Either open `npm run db:studio` → `User` → set `role` to `ADMIN`, or run in psql:
   ```sql
   UPDATE users SET role = 'ADMIN' WHERE email = 'admin@example.com';
   ```
   Sign out and back in, then open http://localhost:5173/admin.
3. **Data:** run `npm run db:seed`, or as admin create a category, then a product with photos. As the customer, book a product and pay with the Sandbox buyer account.

## API reference

Base URL: `http://localhost:3000/api/v1`.

- **Auth:** an HTTP-only `gf_session` cookie, set by login or register.
- **Errors:** JSON `{ statusCode, message, error }`. Validation errors add `errors: { field: [messages] }`.

### Auth

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | `{ email, password, firstName, lastName, phone? }` → `201 { user }` (always a customer) |
| POST | `/auth/login` | Public | `{ email, password }` → `200 { user }` |
| POST | `/auth/logout` | Public | Revokes the session token on the server and clears the cookie → `204` |
| GET | `/auth/me` | Signed in | Current user |

### Catalogue

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/categories` | Public | All categories with product counts |
| GET | `/categories/:id` | Public | One category |
| POST · PATCH · DELETE | `/categories`, `/categories/:id` | Admin | Create, update, delete (`409` while it still has products) |
| GET | `/products` | Public | `?q&categoryId&minPrice&maxPrice&sort&page&pageSize` (`status` only for admins) |
| GET | `/products/:id` | Public | Inactive products are visible to admins only |
| POST · PATCH · DELETE | `/products`, `/products/:id` | Admin | Create, update, delete (`409` while bookings exist) |
| POST | `/products/:id/images` | Admin | Multipart `images`: JPEG/PNG/WebP, ≤ 5 MB each, ≤ 10 per product |
| POST | `/products/:id/images/:imageId/primary` | Admin | Make cover image |
| DELETE | `/products/:id/images/:imageId` | Admin | Remove image and file |

### Bookings

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/bookings/availability` | Public | `?productId&startDate&endDate` → `{ stock, available, days }` |
| POST | `/bookings` | Signed in | `{ productId, startDate, endDate, quantity?, notes? }` |
| GET | `/bookings` | Signed in | Own bookings (admins: all). `?status&q&sort&page&pageSize` |
| GET | `/bookings/:id` | Owner or admin | Includes `permissions` and `payments` |
| PATCH | `/bookings/:id` | Owner or admin | Dates, quantity, notes. `status` is admin-only |
| PATCH | `/bookings/:id/cancel` | Owner or admin | Cancel (customers: before the start date, unpaid only) |

### Payments

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/payments/config` | Public | `{ enabled, clientId, currency, environment: "sandbox", demoPayments }` (public client ID only) |
| POST | `/payments/paypal/create-order` | Booking owner | `{ bookingId }` → `{ paymentId, orderId, amount, currency }` |
| POST | `/payments/paypal/capture-order` | Booking owner | `{ orderId }` → payment |
| POST | `/payments/paypal/cancel-order` | Booking owner | `{ orderId }` (customer closed the PayPal window) |
| POST | `/payments/demo/complete` | Booking owner | `{ bookingId }` → payment. [Test payment](#test-payments-development-only), development only (404 otherwise) |
| GET | `/payments` | Signed in | Own payments (admins: all) |
| GET | `/payments/:id` | Owner or admin | Payment receipt |

### Dashboard (admin only)

All dashboard endpoints accept `?from=YYYY-MM-DD&to=YYYY-MM-DD`. The default is the last 12 months.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/dashboard/summary` | Revenue (completed payments only), bookings by status, customers, products |
| GET | `/dashboard/revenue` | Monthly revenue |
| GET | `/dashboard/bookings` | Bookings by status + recent bookings (`page`, `pageSize`) |
| GET | `/dashboard/top-products` | Most rented products (`page`, `pageSize`) |

### Health

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | API and database status (error details hidden in production) |

Uploaded images are served at `http://localhost:3000/uploads/products/<file>`.

## Scripts

Run from the repository root:

| Script | Description |
| --- | --- |
| `npm run dev` | API and web in watch mode |
| `npm run dev:api` / `npm run dev:web` | One app only |
| `npm run build` | Production builds of both apps |
| `npm start` | Run the production builds (API + Vite preview server) |
| `npm run lint` | oxlint (type-aware for the API) |
| `npm run typecheck` | TypeScript checks for both apps |
| `npm test` | Unit and component tests (API + web) |
| `npm run test:e2e -w @gearflow/api` | API end-to-end tests (HTTP layer, no database needed) |
| `npm run db:seed` | Add the [demo data](#demo-data) (safe to run again) |
| `npm run db:seed:reset` | Remove the demo data only |
| `npm run db:*` | Prisma: `generate`, `validate`, `format`, `migrate`, `migrate:create`, `migrate:deploy`, `migrate:status`, `migrate:reset`, `studio` |

## Testing and quality

| Suite | Tests | Covers |
| --- | --- | --- |
| API unit (Vitest) | 289 | Services, guards, session revocation, DTO validation, booking calculations, availability, status transitions, PayPal client and payment flows, test payments and their production lock, dashboard queries, env validation, demo booking planner |
| API end-to-end (Supertest) | 38 | Routing, authentication on every protected route, validation, cookies, CORS, security headers, upload path safety |
| Web (Vitest + Testing Library) | 140 | Forms and validation, route guards, catalogue filters, booking form, PayPal button flow, test payment option and labels, payment pages, admin pages, dashboard, error page |

What the tests do and don't prove:
- **Doubles:** unit tests replace the database and PayPal with test doubles. They check logic and the exact queries and requests sent, not a live database or PayPal.
- **End-to-end:** the e2e tests run the real Nest application over HTTP without a database.
- **Database integration (one-off run, not part of the suites):** the built API was driven over HTTP against a migrated **PGlite** database (real PostgreSQL compiled to WebAssembly) and passed 47 of 47 checks. They covered auth and roles, catalogue and image upload, bookings and availability, status rules, the dashboard's SQL and logout revocation. PGlite serializes connections, so concurrent booking locks weren't exercised.
- **Demo data:** `db:seed` and `db:seed:reset` were run against a local native PostgreSQL 17 server, including a second seed run that added nothing. A separate PGlite run checked that a reset keeps non-demo users, products, bookings and edited categories.
- **Test payments (one-off run, not part of the suites):** the built API was driven over HTTP against a migrated PGlite database and passed 26 of 26 checks:
  - **Development:** the payment and the booking confirmation were stored correctly, and repeat, foreign and anonymous payments were refused.
  - **Dashboard:** revenue excluded the test payment.
  - **Other environments:** production (including override attempts), `test` and an unset `NODE_ENV` refused test payments and wrote nothing.
- **Not yet verified:** the full app on a native PostgreSQL server, the web UI against real data, and every PayPal Sandbox step. See [docs/LOCAL_VERIFICATION.md](docs/LOCAL_VERIFICATION.md).

## Security

- **Passwords:** Argon2id (OWASP parameters). Hashes are never returned by the API.
- **Sessions:**
  - JWT (HS256) in an HTTP-only, `SameSite=Lax` cookie scoped to `/api`, `Secure` in production.
  - The user is reloaded on every request, so role changes and deleted accounts take effect immediately.
  - Logout revokes the session on the server: every token has a unique ID (`jti`), which is stored until the token would expire. A copied token stops working after logout, while other devices stay signed in.
- **Authorization:**
  - Routes are protected by default.
  - Admin endpoints use `@Roles(ADMIN)`.
  - Customers only ever see their own bookings and payments; other customers' records return `404`.
- **Validation:** strict DTOs reject unknown fields (for example `role`, prices, `currency`). IDs are checked as UUIDs, and referenced records must exist.
- **Uploads:** the file type is detected from content (magic bytes), not the filename or MIME type. Files get server-generated names and size and count limits. Path traversal is blocked.
- **Payments:** amounts always come from the database. Orders are re-verified with PayPal before capture, idempotency keys are used, and duplicate captures are prevented. Sandbox-only base URL.
- **Hardening:** Helmet headers, a CORS allow-list with credentials, rate limiting (10/min on login/register, 20/min on bookings and payments), and safe error responses with no SQL or stack traces.
- **Secrets:** only `.env.example` templates are committed. The API refuses to start without a strong `JWT_SECRET`.

## Limitations

- **Not deployed.** No hosting, CI pipeline or HTTPS setup is included. Blockers and free hosting options are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Not verified against a native PostgreSQL server or the PayPal Sandbox yet.** Follow [docs/LOCAL_VERIFICATION.md](docs/LOCAL_VERIFICATION.md).
- **Payments:**
  - PayPal **Sandbox only**, EUR only. Development also offers simulated [test payments](#test-payments-development-only).
  - Online payment covers the rental total; deposits aren't collected online.
  - **No refund flow:** refunds are issued manually in the PayPal dashboard.
  - No PayPal webhooks: captures held by PayPal are re-checked when the payment is viewed.
- **No "sign out everywhere":** logout revokes the current session only. There's no list of active sessions, and a password change doesn't end other sessions (there's no password change yet).
- **Dependency advisory:** `npm audit` reports 3 high-severity advisories (GHSA-7589-6fvf-x4pw, `effect` ≤ 3.22.0) through the Prisma CLI.
  - **Exposure:** they affect the development tooling only. `effect` isn't in the API's runtime dependency tree and only processes your own `prisma.config.ts`.
  - **No clean fix:** npm offers no fix other than downgrading to Prisma 6, and an `overrides` pin can't be applied reliably in this workspace layout.
  - **Action:** update Prisma when a release ships a patched `effect`.
- **No email:** no email verification, password reset or notifications.
- **Single instance:**
  - Images are stored on the local disk, and rate limits are kept in memory.
  - Multiple API instances would need shared storage (for example S3) and a shared rate-limit store.
- **Admin-only features:** there's no rescheduling screen for customers (the API supports it), and no maintenance or contract management.
- **Registration reveals existing emails** (`409`). This is a common, deliberate usability trade-off.

## License

No license has been chosen yet. All rights reserved by the author until a license is added.
