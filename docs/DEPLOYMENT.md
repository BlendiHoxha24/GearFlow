# Deployment readiness

GearFlow is **not deployed**. This document lists what currently blocks a public deployment, how each blocker can be resolved, and free hosting options suitable for a portfolio demo.

> Free tiers change often. Check each provider's current pricing page before relying on the limits mentioned here.

---

## Blockers

### 1. Cookies need the web app and API on the same site (blocks sign-in)

The session cookie is `SameSite=Lax`, so browsers only send it to the API when the page and the API are on the **same site**.
- **Default subdomains are separate sites:** `gearflow.vercel.app` and `gearflow-api.onrender.com` are different sites, and platform domains like `vercel.app` and `onrender.com` are on the Public Suffix List, so every subdomain counts as its own site.
- **Result:** if the frontend calls the API across sites, users can't stay signed in.

**Resolution (no code change):** serve the API **through the frontend's domain** with a rewrite rule, so the browser only ever talks to one origin:

| Path on the web domain | Proxied to |
| --- | --- |
| `/api/*` | `https://<api-host>/api/*` |
| `/uploads/*` | `https://<api-host>/uploads/*` |

Keep `VITE_API_BASE_URL=/api/v1` (the default). Vercel (`rewrites` in `vercel.json`), Netlify (`_redirects` with status `200`) and Cloudflare Pages all support this.

An alternative is a custom domain for both, for example `app.example.com` and `api.example.com`, which are the same site.

### 2. Uploaded images are stored on local disk (images lost on restart)

`UPLOAD_DIR` is a folder on the API server. Most free hosts use an **ephemeral filesystem**, so uploaded product photos disappear on every redeploy or restart.
- **Short term (demo):** accept it, or re-upload photos after a deploy.
- **Proper fix (code change, next phase):** add an S3-compatible storage driver (for example Cloudflare R2, Backblaze B2 or Supabase Storage) behind the existing `StorageService`, which already handles every write and delete. Files would then be served from the bucket's public URL instead of the API's `/uploads` static route in `setup-app.ts`.

### 3. Production environment must be set explicitly

The API refuses to start with unsafe settings, so these must be configured on the host:

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` (hides error details, enforces secure cookies) |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` (one proxy in front) so rate limits see real client IPs |
| `CORS_ORIGINS` | the public web URL, for example `https://gearflow.vercel.app` |
| `JWT_SECRET` | a new random secret, at least 32 characters, never reused from development |
| `DATABASE_URL` | the provider's connection string, usually with `?sslmode=require` |
| `DATABASE_POOL_MAX` | small, for example `3`–`5`, within the free database's connection limit |
| `APP_TIMEZONE` | your business time zone |
| `PAYPAL_*` | Sandbox credentials (optional) |
| `GEOCODING_EMAIL` | a contact address for the address-search provider (recommended by its usage policy) |
| `GEOCODING_URL`, `VITE_MAP_TILE_URL` | your own geocoding and map tile providers for real traffic (the public OpenStreetMap servers are meant for light use) |

### 4. Migrations must run on deploy

Run `npm run db:migrate:deploy` as a release or pre-start step. The Prisma CLI is a dev dependency, so run migrations from a build step that installs dev dependencies (a normal `npm ci`).

### 5. Single instance only

Rate limits and uploaded files live in one process or disk. Run **one** API instance; scaling out needs shared storage (blocker 2) and a shared rate-limit store.

### Not blockers, but worth knowing

- **Payments are Sandbox only, by design.** Live payments require a deliberate code change to the allowed PayPal hosts.
- **Test payments are off in production.** The simulated "TEST PAYMENT – NO REAL MONEY" option only exists when `NODE_ENV=development`. Setting `NODE_ENV=production` (blocker 3) disables it, and no variable can turn it back on.
- **No email:** there's no password reset or verification, which is acceptable for a demo.
- **Cold starts:** free API hosts usually sleep when idle, so the first request after a pause can take tens of seconds. The web app shows its normal loading and error states meanwhile.

---

## Free hosting options (portfolio demo)

| Part | Options | Notes |
| --- | --- | --- |
| Web (static SPA) | Vercel, Netlify, Cloudflare Pages | Build `npm run build -w @gearflow/web`, publish `apps/web/dist`. Add an SPA fallback (all routes → `index.html`) and the `/api` and `/uploads` rewrites from blocker 1 |
| API (Node.js) | Render (free web service), Koyeb (free instance) | Start command `node apps/api/dist/main.js` after `npm ci && npm run build -w @gearflow/api`. Health check path `/api/v1/health`. Free instances usually sleep when idle |
| PostgreSQL | Neon, Supabase | Both offer free PostgreSQL with storage and compute limits. Use the connection string with SSL (`sslmode=require`); prefer the provider's pooled connection URL if offered |
| Image storage (after blocker 2 is fixed) | Cloudflare R2, Backblaze B2, Supabase Storage | S3-compatible, with free storage allowances |

**Suggested combination:** Neon (database) + Render (API) + Vercel (web, with rewrites to Render).
1. Create the database and copy its connection string.
2. Deploy the API with the production environment above. Run `db:migrate:deploy` once and check `/api/v1/health`.
3. Deploy the web app with rewrites pointing `/api/*` and `/uploads/*` to the API.
4. Set `CORS_ORIGINS` to the web URL.
5. Register and promote an admin, as in the README.

None of this has been set up or tested yet. Treat it as a plan, not a verified recipe.
