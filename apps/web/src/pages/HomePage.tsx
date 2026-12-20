import { Link } from 'react-router'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { SystemStatus } from '../components/SystemStatus'

const lifecycle = [
  { label: 'Available', hint: 'Ready to book' },
  { label: 'Reserved', hint: 'Held for a customer' },
  { label: 'On rent', hint: 'Checked out' },
  { label: 'Returned', hint: 'Back at the depot' },
  { label: 'Inspected', hint: 'Serviced & cleared' },
]

// Each card describes what GearFlow does today ("Available") or what is not built yet ("Planned").
const modules = [
  {
    title: 'Equipment catalogue',
    available: true,
    body: 'Categories, photos, daily rates, deposits and stock levels for every item, with search and filters.',
    icon: (
      <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5m0 0 8-4.5M12 12v9" />
    ),
  },
  {
    title: 'Reservations',
    available: true,
    body: 'Date-range bookings checked against live availability, so units are never double-booked.',
    icon: (
      <path d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3.5 9 2 2 4-4" />
    ),
  },
  {
    title: 'Home delivery',
    available: true,
    body: 'Rent several items in one order and have them delivered, with an optional map pin for the driver.',
    icon: (
      <path d="M3 6h11v10H3V6Zm11 4h4l3 3v3h-7v-6ZM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    ),
  },
  {
    title: 'Online payments',
    available: true,
    body: 'PayPal checkout (Sandbox) with amounts verified on the server and a receipt for every payment.',
    icon: <path d="M3 7h18v10H3V7Zm0 4h18M7 15h3" />,
  },
  {
    title: 'Rental analytics',
    available: true,
    body: 'Revenue by month, bookings by status and the most rented equipment for any date range.',
    icon: <path d="M4 20V10m6 10V4m6 16v-7m4 7H3" />,
  },
  {
    title: 'Maintenance & contracts',
    body: 'Service intervals and inspection records for equipment, and rental agreements kept with every booking.',
    icon: (
      <path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.3-.7-.7-2.3 2.5-2.5Z" />
    ),
  },
]

const stack = ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'NestJS', 'PostgreSQL', 'Prisma']

export function HomePage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader showSectionLinks />

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_80%_-10%,var(--color-forest-100),transparent_70%),radial-gradient(40rem_24rem_at_-10%_10%,var(--color-navy-100),transparent_70%)] opacity-70"
          />
          <div className="relative mx-auto max-w-6xl px-6 pt-20 pb-24 sm:pt-28">
            <p className="inline-flex items-center gap-2 rounded-full border border-forest-200 bg-white/70 px-3 py-1 text-xs font-medium text-forest-700">
              <span className="size-1.5 rounded-full bg-forest-500" />
              Equipment rental platform
            </p>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-navy-900 sm:text-6xl sm:leading-[1.05]">
              Run your rental fleet <span className="text-forest-600">in flow.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-navy-500">
              GearFlow is a calm, single workspace for equipment rental businesses: catalogue,
              reservations, online payments and analytics, without the spreadsheets.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                to="/equipment"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
              >
                Browse equipment
                <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.64l-3.22-3.22a.75.75 0 1 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 1 1-1.06-1.06l3.22-3.22H3.75A.75.75 0 0 1 3 10Z" clipRule="evenodd" />
                </svg>
              </Link>
              <a
                href="#status"
                className="inline-flex items-center rounded-xl border border-navy-200 bg-white px-5 py-3 text-sm font-semibold text-navy-800 transition hover:border-navy-300 hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
              >
                View system status
              </a>
            </div>

            {/* Asset lifecycle */}
            <div className="mt-20 rounded-3xl bg-navy-900 p-6 shadow-[0_30px_60px_-30px_rgba(11,26,44,0.6)] sm:p-10">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-sand-50">One asset, one clear lifecycle</p>
                <p className="text-xs text-navy-300">How GearFlow models every item</p>
              </div>
              <ol className="mt-8 grid gap-3 sm:grid-cols-5">
                {lifecycle.map((step, i) => (
                  <li
                    key={step.label}
                    className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                  >
                    <span className="font-mono text-xs text-forest-300">0{i + 1}</span>
                    <p className="mt-3 text-sm font-semibold text-sand-50">{step.label}</p>
                    <p className="mt-1 text-xs text-navy-300">{step.hint}</p>
                    {i < lifecycle.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 -right-2.5 z-10 hidden size-2 -translate-y-1/2 rounded-full bg-forest-400 ring-4 ring-navy-900 sm:block"
                      />
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Platform */}
        <section id="platform" className="scroll-mt-16 border-t border-navy-900/5 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-forest-600">Platform</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
                Built around how rental teams actually work
              </h2>
              <p className="mt-4 text-navy-500">
                The core modules of GearFlow. Each one ships when it is ready for real
                operations — not before.
              </p>
            </div>

            <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-navy-100 bg-navy-100 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((m) => (
                <article key={m.title} className="flex flex-col bg-white p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700">
                      <svg
                        viewBox="0 0 24 24"
                        className="size-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        {m.icon}
                      </svg>
                    </span>
                    {'available' in m && m.available ? (
                      <span className="rounded-full bg-forest-50 px-2.5 py-1 text-[11px] font-medium text-forest-700">
                        Available
                      </span>
                    ) : (
                      <span className="rounded-full bg-sand-100 px-2.5 py-1 text-[11px] font-medium text-navy-500">
                        Planned
                      </span>
                    )}
                  </div>
                  <h3 className="mt-6 font-semibold text-navy-900">{m.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy-500">{m.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Status */}
        <section id="status" className="scroll-mt-16 border-t border-navy-900/5 bg-sand-100">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-semibold text-forest-600">Foundation</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
                A solid, open-source core
              </h2>
              <p className="mt-4 max-w-lg text-navy-500">
                GearFlow runs on a typed, modular stack end to end. The panel reports the
                live health of the API and its PostgreSQL connection.
              </p>
              <ul className="mt-8 flex flex-wrap gap-2">
                {stack.map((tech) => (
                  <li
                    key={tech}
                    className="rounded-lg border border-navy-900/10 bg-white px-3 py-1.5 text-xs font-medium text-navy-700"
                  >
                    {tech}
                  </li>
                ))}
              </ul>
            </div>
            <SystemStatus />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

