import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ApiError } from '../lib/api'

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' })

export function AccountPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string>()

  // Rendered inside <ProtectedRoute>, so a user is always present here.
  if (auth.status !== 'authenticated') return null
  const { user } = auth

  async function handleLogout() {
    setSigningOut(true)
    setError(undefined)
    try {
      await auth.logout()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign out. Please try again.')
      setSigningOut(false)
    }
  }

  const details: Array<[string, string]> = [
    ['Full name', `${user.firstName} ${user.lastName}`],
    ['Email', user.email],
    ['Phone', user.phone ?? 'Not provided'],
    ['Role', user.role === 'ADMIN' ? 'Administrator' : 'Customer'],
    ['Member since', dateFormatter.format(new Date(user.createdAt))],
  ]

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-forest-600">Account</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900">
                Hello, {user.firstName}
              </h1>
            </div>
            <Button
              variant="secondary"
              onClick={() => void handleLogout()}
              loading={signingOut}
              loadingText="Signing out…"
            >
              Sign out
            </Button>
          </div>

          {error && (
            <div className="mt-6">
              <Alert>{error}</Alert>
            </div>
          )}

          <section className="mt-10 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04),0_8px_24px_-12px_rgba(11,26,44,0.12)]">
            <div className="flex items-center gap-4 border-b border-navy-50 px-6 py-5">
              <span className="flex size-12 items-center justify-center rounded-xl bg-navy-900 text-lg font-semibold text-sand-50">
                {user.firstName.charAt(0).toUpperCase()}
                {user.lastName.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-navy-900">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-sm text-navy-500">{user.email}</p>
              </div>
              <span
                className={`ml-auto rounded-full px-2.5 py-1 text-xs font-medium ${
                  user.role === 'ADMIN'
                    ? 'bg-navy-900 text-sand-50'
                    : 'bg-forest-50 text-forest-700'
                }`}
              >
                {user.role === 'ADMIN' ? 'Admin' : 'Customer'}
              </span>
            </div>

            <dl className="divide-y divide-navy-50">
              {details.map(([label, value]) => (
                <div key={label} className="grid gap-1 px-6 py-4 sm:grid-cols-3 sm:gap-4">
                  <dt className="text-sm text-navy-500">{label}</dt>
                  <dd className="text-sm font-medium break-words text-navy-900 sm:col-span-2">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <Link
            to="/bookings"
            className="mt-6 flex items-center justify-between rounded-2xl border border-navy-100 bg-white px-6 py-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 hover:bg-sand-50"
          >
            <span>
              <span className="block font-semibold text-navy-900">My bookings</span>
              <span className="block text-sm text-navy-500">View, track and cancel your reservations</span>
            </span>
            <span aria-hidden="true" className="text-navy-400">→</span>
          </Link>

          <Link
            to="/orders"
            className="mt-3 flex items-center justify-between rounded-2xl border border-navy-100 bg-white px-6 py-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 hover:bg-sand-50"
          >
            <span>
              <span className="block font-semibold text-navy-900">My delivery orders</span>
              <span className="block text-sm text-navy-500">Track your home delivery orders</span>
            </span>
            <span aria-hidden="true" className="text-navy-400">→</span>
          </Link>

          <Link
            to="/account/payments"
            className="mt-3 flex items-center justify-between rounded-2xl border border-navy-100 bg-white px-6 py-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 hover:bg-sand-50"
          >
            <span>
              <span className="block font-semibold text-navy-900">Payment history</span>
              <span className="block text-sm text-navy-500">Receipts for your PayPal payments</span>
            </span>
            <span aria-hidden="true" className="text-navy-400">→</span>
          </Link>

          <p className="mt-6 text-xs text-navy-400">
            Your session is stored in a secure, HTTP-only cookie and ends when you sign out
            or after it expires.
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
