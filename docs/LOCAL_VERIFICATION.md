# Local end-to-end verification (PostgreSQL + PayPal Sandbox)

A step-by-step checklist for the first full run of GearFlow on your own machine (Windows, PowerShell). Tick each box as you go. Every step says what you should see; if you see something else, stop and note the exact message.

> **Sandbox only.** Use PayPal **Sandbox** credentials and Sandbox **test buyer** accounts only. Never enter real PayPal credentials or real card details.

---

## 0. What has already been verified (and what hasn't)

| Verified | How |
| --- | --- |
| Lint, type checks, production builds, 420+ automated tests | `npm run lint`, `typecheck`, `test`, `test:e2e`, `build` |
| The committed migration applies cleanly and matches `schema.prisma` (no drift) | `prisma migrate deploy` + `prisma migrate diff` against **PGlite**: real PostgreSQL compiled to WebAssembly, not a native PostgreSQL server |
| The built API works over HTTP against that migrated database (47 checks: auth, roles, catalogue, image upload, bookings, availability, dashboard SQL, logout revocation) | A scripted HTTP test run against PGlite |

**Not verified yet:** a native PostgreSQL installation, the web UI against real data, real concurrency (PGlite serializes connections), and every PayPal Sandbox step. That's what this checklist is for.

---

## 1. Prerequisites

- [ ] Node.js 20.19+ (`node -v`)
- [ ] PostgreSQL 14+ installed from https://www.postgresql.org/download/windows/ (keep port **5432**; remember the `postgres` password)
- [ ] Dependencies installed:
  ```powershell
  cd D:\Projects\GearFlow
  npm install
  ```
  **Expect:** finishes with `Generated Prisma Client`.

## 2. Database

- [ ] Open **SQL Shell (psql)** from the Start menu, sign in as `postgres`, and run (choose your own password):
  ```sql
  CREATE USER gearflow_app WITH PASSWORD 'choose-a-strong-password';
  CREATE DATABASE gearflow OWNER gearflow_app;
  ```
  `ALTER USER gearflow_app CREATEDB;` is only needed later, if you change `schema.prisma` and run `npm run db:migrate` (it creates a temporary shadow database).
- [ ] In `apps/api/.env` set:
  ```env
  DATABASE_URL=postgresql://gearflow_app:choose-a-strong-password@localhost:5432/gearflow?schema=public
  ```
  URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, `/` → `%2F`).
- [ ] `JWT_SECRET` in `apps/api/.env` is set (≥ 32 characters). If not:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```
- [ ] Apply the committed migration:
  ```powershell
  npm run db:migrate:deploy
  npm run db:migrate:status
  ```
  **Expect:** `Applying migration 20261202095540_init` and then `Database schema is up to date!`

## 3. Start the apps

- [ ] `npm run dev`
- [ ] Open http://localhost:3000/api/v1/health
  **Expect:** `"status":"ok"` and `"database":{"status":"up",…}`.
- [ ] Open http://localhost:5173. **Expect:** the home page with no error banner.

## 4. Accounts

- [ ] Register a **customer** at http://localhost:5173/register. **Expect:** you land on `/account`.
- [ ] Sign out. Register a second account for the **admin**.
- [ ] Promote it in psql (connected to `gearflow`):
  ```sql
  UPDATE users SET role = 'ADMIN' WHERE email = 'your-admin@example.com';
  ```
- [ ] Reload the page. **Expect:** an **Admin** link in the header; `/admin` shows the dashboard with empty states.

## 5. Catalogue (as admin)

- [ ] Admin → Categories → **New category** (for example "Cameras"). **Expect:** it appears with 0 products.
- [ ] Admin → Products → **New product**: daily rate `25.50`, deposit `100`, units `2`, plus 1–2 JPEG/PNG photos.
  **Expect:** "Product created." and the photos appear; the first one is marked **Cover**.
- [ ] Try uploading a `.txt` file renamed to `.png`. **Expect:** it is refused.
- [ ] Open http://localhost:5173/equipment in a private window (signed out). **Expect:** the product card with photo and `€25.50 / day`; search by brand or model finds it.

## 6. Bookings (as customer)

- [ ] Open the product, choose dates ~10 days ahead for 3 days, quantity 2.
  **Expect:** "2 of 2 available", estimate `€153.00`, deposit `€200.00`.
- [ ] **Request booking.** **Expect:** confirmation page; status **Pending**.
- [ ] Try another booking for overlapping dates (quantity 1). **Expect:** "Fully booked for these dates".
- [ ] As admin, change the product's daily rate to `99`. As customer, reopen the booking. **Expect:** it still shows `€25.50` and `€153.00`.
- [ ] Concurrency (optional, needs a native PostgreSQL): with 1 unit left, submit the same booking from two browsers at the same moment. **Expect:** exactly one succeeds; the other gets "fully booked".

## 7. PayPal Sandbox payment

- [ ] At https://developer.paypal.com → **Apps & Credentials** → **Sandbox**, open or create an app and copy its **Client ID** and **Secret**.
- [ ] In `apps/api/.env`:
  ```env
  PAYPAL_CLIENT_ID=<sandbox client id>
  PAYPAL_CLIENT_SECRET=<sandbox secret>
  PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com
  ```
  Restart `npm run dev`.
- [ ] http://localhost:3000/api/v1/payments/config **Expect:** `"enabled":true` and your client ID (never the secret).
- [ ] In the PayPal developer dashboard → **Testing Tools → Sandbox Accounts**, note the **Personal** (buyer) account email and password.
- [ ] As the customer, open the pending booking → **PayPal** button → sign in with the **Sandbox buyer** → approve.
  **Expect:** "Payment successful" page with a transaction ID; booking becomes **Confirmed** and **Paid**.
- [ ] In the PayPal Sandbox dashboard (or https://www.sandbox.paypal.com with the business test account), confirm the transaction and amount `€153.00`.
- [ ] Booking page: **Expect:** no payment button any more, "View receipt" link, and no "Cancel booking" for the customer (paid bookings need a refund).
- [ ] **Cancelled checkout:** make a new booking, open PayPal, then close the popup. **Expect:** "Payment cancelled. You have not been charged."; under Admin → Bookings the attempt shows as **Cancelled**.
- [ ] **Double payment:** reload the paid booking and confirm there is no way to pay again. Optionally call `POST /api/v1/payments/paypal/capture-order` again with the same order ID. **Expect:** the stored result, no second capture in PayPal.

## 8. Admin dashboard

- [ ] `/admin` → **Last 30 days**. **Expect:** revenue `€153.00` from 1 payment; bookings by status match what you created; the most rented list shows the product.
- [ ] **Show table** on each chart. **Expect:** the same numbers as the chart.

## 9. Sessions and logout

- [ ] Sign in as the customer. In DevTools → Application → Cookies, copy the value of `gf_session`.
- [ ] Sign out. Then call the API with the copied cookie:
  ```powershell
  curl.exe -i http://localhost:3000/api/v1/auth/me -H "Cookie: gf_session=<copied value>"
  ```
  **Expect:** `401` ("Your session is invalid or has expired"). The token was revoked on the server.

## 10. Wrap-up

- [ ] Stop the apps (Ctrl+C).
- [ ] Note any step that did not match its **Expect** line, with the exact message from the browser or terminal.
