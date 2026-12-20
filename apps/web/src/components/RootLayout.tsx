import { useEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useMatches, useNavigation } from 'react-router'
import { useSlowRequests } from '../lib/api-activity'
import { focusMain } from '../lib/focus'
import { applyPageMeta, type RouteHandle } from '../lib/page-meta'

/**
 * Wraps every page: sets its title, puts focus and scroll position where a full
 * page load would, and shows two app-wide signals:
 * - a thin progress bar while the next page (or its code) is loading;
 * - a notice when the API takes long to answer, typically because free hosting
 *   is waking it up. It never hides errors: requests still fail visibly.
 */
export function RootLayout() {
  useRouteMeta()
  useFocusOnNavigation()
  return (
    <>
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          focusMain()
        }}
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-sand-50 focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
      >
        Skip to content
      </a>
      <NavigationProgress />
      <Outlet />
      <ServerWakeNotice />
      <ScrollRestoration />
    </>
  )
}

/** Applies the title and search-engine tags of the matched route (see router.tsx). */
function useRouteMeta() {
  const { pathname } = useLocation()
  const meta = useMatches()
    .map((match) => (match.handle as RouteHandle | undefined)?.meta)
    .findLast(Boolean)
  useEffect(() => {
    if (meta) applyPageMeta(meta)
  }, [meta, pathname])
}

/**
 * After moving to another page, focus goes to its content, unless the page focused
 * a field itself. Otherwise focus stays on a link that no longer exists.
 */
function useFocusOnNavigation() {
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    if (!document.activeElement?.closest('main')) focusMain()
  }, [pathname])
}

function NavigationProgress() {
  const navigating = useNavigation().state !== 'idle'
  // Only show it for navigations that take noticeably long, to avoid flicker.
  const [delayPassed, setDelayPassed] = useState(false)
  useEffect(() => {
    if (!navigating) return
    const timer = window.setTimeout(() => setDelayPassed(true), 150)
    return () => {
      window.clearTimeout(timer)
      setDelayPassed(false)
    }
  }, [navigating])

  if (!navigating || !delayPassed) return null
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-forest-100"
    >
      <div className="h-full w-1/3 animate-[gf-progress_1.1s_ease-in-out_infinite] bg-forest-600 motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  )
}

function ServerWakeNotice() {
  const slow = useSlowRequests()
  if (!slow) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-xl border border-navy-100 bg-white px-4 py-3 text-sm text-navy-700 shadow-[0_8px_24px_-8px_rgba(11,26,44,0.25)]"
    >
      <span className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-forest-200 border-t-forest-600 motion-reduce:animate-none" aria-hidden="true" />
      <p>
        <span className="font-medium text-navy-900">Waking up the server…</span> The demo runs on free hosting that
        sleeps when idle, so this first load can take up to a minute.
      </p>
    </div>
  )
}
