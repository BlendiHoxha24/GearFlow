import { useSyncExternalStore } from 'react'

/**
 * Tracks API requests in flight so the app can explain long waits. On free
 * hosting the API sleeps when idle, and the first request after a pause can take
 * up to a minute while it starts.
 */
export const SLOW_REQUEST_MS = 4_000

let pending = 0
let slow = 0
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

/** Call when a request starts; call the returned function when it settles. */
export function trackRequest(): () => void {
  pending++
  let isSlow = false
  const timer = setTimeout(() => {
    isSlow = true
    slow++
    notify()
  }, SLOW_REQUEST_MS)
  let done = false
  return () => {
    if (done) return
    done = true
    clearTimeout(timer)
    pending--
    if (isSlow) {
      slow--
      notify()
    }
  }
}

/** True while at least one request has been waiting longer than SLOW_REQUEST_MS. */
export function useSlowRequests(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => slow > 0,
    () => false,
  )
}

/** For tests. */
export function pendingRequestCount(): number {
  return pending
}
