import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { cartCount, useCart } from '../cart/cart-store'
import { Logo } from './Logo'

const navLink =
  'rounded-lg px-2.5 py-2 whitespace-nowrap transition hover:bg-navy-900/5 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-forest-500 sm:px-3'

export function SiteHeader({ showSectionLinks = false }: { showSectionLinks?: boolean }) {
  const auth = useAuth()
  const items = cartCount(useCart())
  const isAdmin = auth.status === 'authenticated' && auth.user.role === 'ADMIN'

  return (
    <header className="sticky top-0 z-20 border-b border-navy-900/5 bg-sand-50/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link to="/" aria-label="GearFlow home">
          {/* Only the symbol where the links need the room; admins have one link more. */}
          <Logo wordmarkClassName={isAdmin ? 'max-[389px]:hidden' : 'max-[359px]:hidden'} />
        </Link>

        <div className="flex min-w-0 items-center gap-0.5 text-sm font-medium text-navy-600 sm:gap-1">
          <Link to="/equipment" className={navLink}>
            Equipment
          </Link>
          {showSectionLinks && (
            <a href="#platform" className={`hidden lg:inline-block ${navLink}`}>
              Platform
            </a>
          )}
          {auth.status === 'authenticated' && (
            <Link to="/bookings" className={`hidden sm:inline-block ${navLink}`}>
              My bookings
            </Link>
          )}
          {auth.status === 'authenticated' && (
            <Link to="/orders" className={`hidden md:inline-block ${navLink}`}>
              My orders
            </Link>
          )}
          <Link
            to="/cart"
            className={`relative inline-flex items-center ${navLink}`}
            aria-label={items ? `Delivery cart, ${items} ${items === 1 ? 'item' : 'items'}` : 'Delivery cart'}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6.2M9 20h.01M17 20h.01" />
            </svg>
            {items > 0 && (
              <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-forest-600 px-1 text-[10px] leading-4.5 font-semibold text-white">
                {items > 99 ? '99+' : items}
              </span>
            )}
          </Link>
          {isAdmin && (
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
                // On phones "Sign in" is enough (the sign-in page links to registration).
                className="ml-1 hidden rounded-xl bg-navy-900 px-4 py-2 font-semibold whitespace-nowrap text-sand-50 shadow-sm transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500 sm:inline-block"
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
