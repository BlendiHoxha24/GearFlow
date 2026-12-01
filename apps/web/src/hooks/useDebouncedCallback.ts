import { useEffect, useLayoutEffect, useRef } from 'react'

/** Returns a function that calls `callback` once input has settled for `delay` ms. */
export function useDebouncedCallback<A extends unknown[]>(
  callback: (...args: A) => void,
  delay: number,
): (...args: A) => void {
  const timer = useRef<number | undefined>(undefined)
  const latest = useRef(callback)

  useLayoutEffect(() => {
    latest.current = callback
  })

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (...args: A) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => latest.current(...args), delay)
  }
}
