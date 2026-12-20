import type { ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import type { Role } from '../auth/types'
import { safeRedirectPath } from '../auth/validation'
import { FullPageSpinner } from '../components/ui/Spinner'
import { ErrorState } from '../components/ui/States'

interface ProtectedRouteProps {
  /** When set, only users with one of these roles may enter. */
  roles?: Role[]
  children?: ReactNode
}

/** Renders child routes only for signed-in users (optionally with a given role). */
export function ProtectedRoute({ roles, children }: ProtectedRouteProps) {
  const auth = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') {
    return <FullPageSpinner label="Checking your session…" />
  }

  // Not the same as signed out: asking for a password now would only confuse people.
  if (auth.status === 'unauthenticated' && auth.unverified) {
    return (
      <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-sand-50 px-6">
        <ErrorState
          pageTitle
          title="We can’t reach GearFlow right now"
          message="You may still be signed in. Check your connection and try again."
          onRetry={() => void auth.refresh()}
        />
      </main>
    )
  }

  if (auth.status === 'unauthenticated') {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  if (roles && !roles.includes(auth.user.role)) {
    return (
      <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-sand-50 px-6 text-center">
        <p className="text-sm font-semibold text-forest-600">403</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy-900">
          You don’t have access to this page
        </h1>
        <Link to="/" className="mt-6 text-sm font-semibold text-forest-700 hover:text-forest-600">
          Back to home
        </Link>
      </main>
    )
  }

  return children ?? <Outlet />
}

/** Renders child routes only for signed-out users (e.g. login/register). */
export function GuestRoute({ children }: { children?: ReactNode }) {
  const auth = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') {
    return <FullPageSpinner label="Loading…" />
  }

  if (auth.status === 'authenticated') {
    const from = (location.state as { from?: unknown } | null)?.from
    return <Navigate to={safeRedirectPath(from)} replace />
  }

  return children ?? <Outlet />
}
