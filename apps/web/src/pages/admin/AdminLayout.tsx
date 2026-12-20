import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { Logo } from '../../components/Logo'

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const NAV: Array<{ to: string; label: string; icon: ReactNode; end?: boolean }> = [
  { to: '/admin', label: 'Dashboard', end: true, icon: icon('M4 13h6V4H4v9Zm10 7h6v-9h-6v9ZM4 20h6v-4H4v4Zm10-16v4h6V4h-6Z') },
  { to: '/admin/bookings', label: 'Bookings', icon: icon('M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z') },
  { to: '/admin/orders', label: 'Orders', icon: icon('M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6ZM7 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z') },
  { to: '/admin/products', label: 'Products', icon: icon('M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Zm0 0 8 4.5m0 0 8-4.5M12 12v9') },
  { to: '/admin/categories', label: 'Categories', icon: icon('M4 6h16M4 12h16M4 18h10') },
  { to: '/admin/delivery', label: 'Delivery', icon: icon('M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z') },
]

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {NAV.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-forest-400 ${
                isActive ? 'bg-white/10 text-sand-50' : 'text-navy-300 hover:bg-white/5 hover:text-sand-50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? 'text-forest-300' : ''}>{item.icon}</span>
                {item.label}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

function SidebarFooter() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string>()
  if (auth.status !== 'authenticated') return null

  async function signOut() {
    setSigningOut(true)
    setError(undefined)
    try {
      await auth.logout()
      navigate('/')
    } catch {
      setError('Could not sign out. Check your connection and try again.')
      setSigningOut(false)
    }
  }

  return (
    <div className="space-y-3 border-t border-white/10 pt-4">
      <Link to="/" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-navy-300 transition hover:bg-white/5 hover:text-sand-50">
        ← Back to site
      </Link>
      <div className="flex items-center gap-3 px-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-forest-600 text-sm font-semibold text-white">
          {auth.user.firstName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-sand-50">
            {auth.user.firstName} {auth.user.lastName}
          </p>
          <p className="truncate text-xs text-navy-300">{auth.user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={signingOut}
          className="rounded-lg px-2 py-1 text-xs font-medium text-navy-300 hover:bg-white/5 hover:text-sand-50 disabled:opacity-60"
        >
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
      {error && (
        <p role="alert" className="px-3 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}

/** Admin shell: fixed navy sidebar on desktop, top bar with a slide-down menu on mobile. */
export function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <div className="min-h-dvh bg-sand-50">
      {/* Desktop sidebar */}
      <aside aria-label="Admin sidebar" className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-950 px-4 py-6 lg:flex">
        <Link to="/admin" className="flex items-center gap-2 px-3" aria-label="GearFlow admin home">
          <Logo inverted />{' '}
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-navy-200 uppercase">
            Admin
          </span>
        </Link>
        <nav aria-label="Admin" className="mt-10 flex-1">
          <NavItems />
        </nav>
        <SidebarFooter />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 bg-navy-950 lg:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/admin" className="flex items-center gap-2" aria-label="GearFlow admin home">
            <Logo inverted />
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="admin-mobile-nav"
            className="rounded-lg p-2 text-navy-200 hover:bg-white/10"
          >
            <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path strokeLinecap="round" d={menuOpen ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} />
            </svg>
          </button>
        </div>
        {menuOpen && (
          <nav id="admin-mobile-nav" aria-label="Admin" className="max-h-[calc(100dvh-4rem)] space-y-4 overflow-y-auto border-t border-white/10 px-4 pt-3 pb-5">
            <NavItems onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter />
          </nav>
        )}
      </header>

      <main id="main" className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
