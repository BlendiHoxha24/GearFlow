import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Logo } from './Logo'

const navLink =
  'rounded-lg px-3 py-2 transition hover:bg-navy-900/5 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-forest-500'

export function SiteHeader({ showSectionLinks = false }: { showSectionLinks?: boolean }) {
  const auth = useAuth()

  return (
    <header className="sticky top-0 z-20 border-b border-navy-900/5 bg-sand-50/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <Link to="/" aria-label="GearFlow home">
          <Logo />
        </Link>

        <div className="flex items-center gap-1 text-sm font-medium text-navy-600">
          <Link to="/equipment" className={navLink}>
            Equipment
          </Link>
          {showSectionLinks && (
            <a href="#platform" className={`hidden md:inline-block ${navLink}`}>
              Platform
            </a>
          )}
          {auth.status === 'authenticated' && (
            <Link to="/bookings" className={`hidden sm:inline-block ${navLink}`}>
              My bookings
            </Link>
          )}
          {auth.status === 'authenticated' && auth.user.role === 'ADMIN' && (
            <Link to="/admin" className={navLink}>
              Admin
            </Link>
          )}
          <span aria-hidden="true" className="mx-2 hidden h-5 w-px bg-navy-900/10 sm:block" />

          {auth.status === 'loading' ? (
            <span className="h-9 w-24 animate-pulse rounded-xl bg-navy-900/5" aria-hidden="true" />
          ) : auth.status === 'authenticated' ? (
            <Link
              to="/account"
              className="inline-flex items-center gap-2 rounded-xl py-1.5 pr-3 pl-1.5 transition hover:bg-navy-900/5 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-forest-500"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-navy-900 text-xs font-semibold text-sand-50">
                {auth.user.firstName.charAt(0).toUpperCase()}
              </span>
              <span className="hidden sm:inline">{auth.user.firstName}</span>
            </Link>
          ) : (
            <>
              <Link to="/login" className={navLink}>
                Sign in
              </Link>
              <Link
                to="/register"
                className="ml-1 rounded-xl bg-navy-900 px-4 py-2 font-semibold text-sand-50 shadow-sm transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
