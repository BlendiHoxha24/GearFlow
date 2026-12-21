# Final verification, 20 December 2026

Checked against an isolated local PostgreSQL 17 database with demo data
and a simulated PayPal. The live site was only read. The table was updated
later the same day for the second round: database checks, security headers, more browsers.

- **VERIFIED**: run or measured on the final code, or read line by line where noted as "code review".
- **PARTIALLY VERIFIED**: part of it has evidence; the rest is named.
- **NOT TESTED**: no evidence.
- **FAILED**: checked, and not as it should be.
- **Not in the product**: the prompt lists it, but GearFlow has no such feature. Not counted.

## Phases 1–2: discovery and business logic

| Requirement | Result | Evidence |
| --- | --- | --- |
| Repository, architecture, configuration, Git state | VERIFIED | Code review of the API modules and main web modules; documented in README and CLAUDE.md |
| TODO/FIXME, unused code, skipped tests, `any` | VERIFIED | Text search: none; lint clean |
| Outdated packages | PARTIALLY VERIFIED | Listed; minor and patch updates are available and were not applied |
| Invalid dates, quantities, addresses, missing data | VERIFIED | Endpoint script: 10 bad bookings and 6 bad orders refused with 400 |
| Double bookings, duplicate orders | VERIFIED | 150 simultaneous bookings for 5 units gave 5 bookings; 4 identical orders gave 1; a double click gave 1 |
| Status transitions, cancellation | VERIFIED | Full booking and order lifecycles, skipped steps and final states refused |
| Calculations | VERIFIED | Totals checked for bookings, edits, orders and payments; a price sent by the client is refused |
| Dashboard statistics | PARTIALLY VERIFIED | Ranges and charts work, unit tests pass; totals were not recomputed by hand in this round. Pay-on-delivery orders are not counted as revenue |
| Customer and administrator experience | VERIFIED | Click-through journeys below |
| Staff, maintenance, contracts, notifications | Not in the product | |

## Phases 3–4 and 10: design, responsive layout, accessibility

| Requirement | Result | Evidence |
| --- | --- | --- |
| 16 widths, 320–2560 px, every route | VERIFIED | 38 pages × 16 widths = 608 views, no horizontal overflow, run twice |
| Component behaviour, states, feedback, confirmations | VERIFIED | Dialogs, filters, tabs, paging, empty, loading and error states used in the browser |
| Visual design quality | PARTIALLY VERIFIED | Reviewed in an earlier round; not every screen was looked at again after the last small changes |
| WCAG 2.2 AA, automatic checks | VERIFIED | axe at 390 and 1280 px on all 38 pages: 0 findings |
| Keyboard only: sign in, book, cancel | VERIFIED | Focus visible, trapped in the dialog and returned. Repeated in Chromium, Firefox and WebKit, with dates typed on the keyboard |
| Touch targets, reduced motion, 200% zoom | VERIFIED | 5 pages have no target under 24 px; nothing moves under reduced motion; 640 px width fits |
| Screen readers | NOT TESTED | None available here |
| Chromium, Firefox, WebKit (Safari's engine) | VERIFIED | 25 pages and 9 journeys in each of 7 profiles, including emulated iPhone, iPad and Pixel: no overflow, broken image, axe finding or console error |
| Safari itself, real phones | NOT TESTED | No Mac or device here |

## Phase 5: frontend

| Requirement | Result | Evidence |
| --- | --- | --- |
| Navigation, buttons, forms, filters, sorting, protected routes | VERIFIED | Three scripted journeys covering visitor, customer and administrator |
| Every single control | PARTIALLY VERIFIED | Address search was used with a simulated answer; location sharing was not used |
| Types, lint, effects, cleanup, stale state | VERIFIED | Type check and lint clean; code review |
| Session expiry, lost connection, server errors | VERIFIED | Returns to sign-in and back; retry recovers; 500 and 503 explained. Fixed: losing the connection before a page's code had loaded was reported as "GearFlow was updated" |

## Phases 6–7: API and database

| Requirement | Result | Evidence |
| --- | --- | --- |
| Validation, status codes, roles, ownership, paging | VERIFIED | Endpoint script 206/206 |
| Bad input never causes a 500 | VERIFIED | 60 malformed bodies and 45 odd queries |
| Race conditions | VERIFIED | Six races reproduced before and correct after the fixes |
| Database outage | VERIFIED | 503 while stopped, recovers without restarting the API |
| Migrations match the schema | VERIFIED | `prisma migrate diff`: no difference |
| Data integrity | VERIFIED | Queries return 0, apart from 2 rows left by reproducing bugs before their fixes |
| Database-level checks on amounts and dates | VERIFIED | Seven CHECK constraints, tried on an empty database, a demo copy and one with 200,000 bookings. No row changed, 8 bad updates refused, undo tested |
| Business data on the live database | NOT TESTED | Not accessed |

## Phase 8: security

| Requirement | Result | Evidence |
| --- | --- | --- |
| Sign-in, sign-out, hashing, cookies, token tampering | VERIFIED | Security script; signed-out tokens are refused |
| Injection, access to others' data, role escalation, mass assignment, CORS | VERIFIED | Security and endpoint scripts |
| File uploads | VERIFIED | HTML disguised as PNG, SVG and files over 5 MB refused |
| Sign-in limit per account | VERIFIED | 14 attempts from 14 addresses: 10 accepted, then 429 |
| Rate limits per address on the live site | FAILED | Not effective; see DEPLOYMENT.md |
| Security headers on the web pages | PARTIALLY VERIFIED | In `netlify.toml`; tested locally in three browser engines. PayPal entries untested. Not live until Netlify builds |
| Secrets | VERIFIED | gitleaks: 4 known made-up test values, none in the new commits |
| Dependencies | PARTIALLY VERIFIED | Advisories remain in development tools, without a safe fix |
| Password reset | Not in the product | |

## Phase 9: performance

| Requirement | Result | Evidence |
| --- | --- | --- |
| LCP, FCP, CLS, local | VERIFIED | LCP 64–216 ms, CLS at most 0.018. Booking list CLS was 0.171 and is now 0 |
| INP | PARTIALLY VERIFIED | Slowest of a few interactions 128 ms with a 4× slower processor, Chromium only |
| API with 20,000 products and 200,000 bookings | VERIFIED | Common requests 3–140 ms; admin search 235 ms; page 10,000 of bookings 2.3 s |
| Bundle | VERIFIED | Main file 122 kB gzipped; admin and charts load separately |
| Speed of the new version on the live site | NOT TESTED | Not deployed |

## Phase 11: search engines

| Requirement | Result | Evidence |
| --- | --- | --- |
| Titles, robots, sitemap, alt texts, private pages hidden | VERIFIED | Read on all 38 pages |
| HTTP status of unknown pages | FAILED | Answer 200 (marked noindex), because the site is a single-page app |

## Phases 12–15: tests, automation, readiness

| Requirement | Result | Evidence |
| --- | --- | --- |
| Unit tests | VERIFIED | Web 213/213, API 434/434 |
| API end-to-end tests | VERIFIED | 49/49. Random crashes on Windows come from Node 24.15.0 (11 of 100 runs; 0 of 100 on 24.14.1 and on 24.24.0). They run without a database, so they cover validation, access and errors; the scripts above used a real one |
| Types, lint, production build | VERIFIED | No errors |
| Browser journeys kept as automated tests | FAILED | They were run from temporary scripts and are not part of the repository |
| Simulated PayPal, test payments | VERIFIED | Paid once, declined, cancelled, foreign and repeated captures |
| Real PayPal Sandbox | NOT TESTED | No keys |
| Three independent passes | VERIFIED | Code and database; interface and endpoints; full repeat on the final build |
| Live site running this code | NOT TESTED | Needs a deployment |
| Staff role, user management, business profile, reports | Not in the product | |

## Website pass, 21 December 2026

Run on a fresh local copy with demo data, against the production build served with the
`netlify.toml` headers. Nothing was deployed.

| Check | Result | Evidence |
| --- | --- | --- |
| Every route at 16 widths, 320–2560 px | VERIFIED | 26 routes, 416 views: no overflow, broken image, missing heading or console error; axe at 390 and 1280 px: 0 findings |
| Journeys in Chromium, Firefox and WebKit, plus iPhone, iPad, Pixel and Galaxy Tab emulation | VERIFIED | 15 of 15 steps in each of 7 profiles: register, book, test payment, cancel, delivery order, sign out, admin confirm, order lifecycle, category and product create/delete, photo add/replace/delete, delivery settings, dashboard, navigation |
| Duplicate API requests | VERIFIED | 17 pages, 1–5 requests each, none repeated |
| Fixed: malformed record address | VERIFIED | Showed the server's "Validation failed (uuid is expected)"; now the normal not-found view, without a request |
| Fixed: photo buttons on tablets | VERIFIED | Remove and cover buttons only appeared on hover from 640 px up, so touch tablets couldn't use them |
| Fixed: admin tables on phones | VERIFIED | Bookings, orders and products scrolled sideways; now one card per row below 768 px |
| Design polish | VERIFIED | Product details sit under the photo on wide screens; uppercase labels and the dashboard greeting removed; long names in "Most rented equipment" wrap |
