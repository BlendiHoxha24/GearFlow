import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from './Logo'

interface AuthLayoutProps {
  title: string
  subtitle: ReactNode
  children: ReactNode
}

const highlights = [
  'One workspace for your whole rental fleet',
  'Clear asset lifecycle from booking to inspection',
  'Built on an open, typed and secure foundation',
]

/** Split-screen layout shared by the sign-in and sign-up pages. */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_28rem_at_110%_-10%,rgba(78,166,122,0.28),transparent_70%),radial-gradient(30rem_24rem_at_-20%_110%,rgba(63,86,119,0.45),transparent_70%)]"
        />
        <Link to="/" className="relative w-fit" aria-label="GearFlow home">
          <Logo inverted />
        </Link>

        <div className="relative max-w-md">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-sand-50">
            Keep every asset <span className="text-forest-300">in flow.</span>
          </p>
          <ul className="mt-8 space-y-4">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-navy-200">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-forest-500/20 text-forest-300">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="size-3" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z" clipRule="evenodd" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-navy-300">
          Sessions use secure, HTTP-only cookies.
        </p>
      </aside>

      {/* Form panel */}
      <main id="main" className="flex flex-col bg-sand-50">
        <div className="flex h-16 items-center justify-between px-6 lg:hidden">
          <Link to="/" aria-label="GearFlow home">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-navy-900">{title}</h1>
            <p className="mt-2 text-sm text-navy-500">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </main>
    </div>
  )
}
