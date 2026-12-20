import { Link } from 'react-router'
import { Logo } from '../components/Logo'

export function NotFoundPage() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-sand-50 px-6 text-center">
      <Link to="/" aria-label="GearFlow home">
        <Logo />
      </Link>
      <p className="mt-10 text-sm font-semibold text-forest-600">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900">
        Page not found
      </h1>
      <p className="mt-3 text-navy-500">The page you’re looking for doesn’t exist.</p>
      <Link
        to="/"
        className="mt-8 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-sand-50 transition hover:bg-navy-800"
      >
        Back to home
      </Link>
    </main>
  )
}
