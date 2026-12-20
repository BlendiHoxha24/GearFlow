import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Logo } from '../components/Logo'
import { NotFoundPage } from './NotFoundPage'

/** A lazily loaded page failed to download: the connection dropped, or a new version was deployed. */
function isChunkLoadError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(error.message)
  )
}

/** Shown when a page throws while rendering or loading (never exposes technical details). */
export function RouteErrorPage() {
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />

  if (import.meta.env.DEV) console.error(error)
  const chunk = isChunkLoadError(error)

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-sand-50 px-6 text-center">
      <Link to="/" aria-label="GearFlow home">
        <Logo />
      </Link>
      <p className="mt-10 text-sm font-semibold text-forest-600">{chunk ? 'Not loaded' : 'Error'}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900">
        {chunk ? "This page couldn't load" : 'Something went wrong'}
      </h1>
      <p className="mt-3 max-w-md text-navy-500">
        {chunk
          ? 'Your connection may have dropped, or GearFlow was just updated. Check your connection, then reload the page.'
          : 'An unexpected error stopped this page from loading. Please try again.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-sand-50 transition hover:bg-navy-800"
        >
          Reload page
        </button>
        <Link
          to="/"
          className="rounded-xl border border-navy-200 bg-white px-5 py-3 text-sm font-semibold text-navy-800 transition hover:bg-sand-100"
        >
          Back to home
        </Link>
      </div>
    </main>
  )
}
