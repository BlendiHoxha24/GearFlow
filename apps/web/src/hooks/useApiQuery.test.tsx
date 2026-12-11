import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { RootLayout } from '../components/RootLayout'
import { pendingRequestCount, SLOW_REQUEST_MS, trackRequest, useSlowRequests } from '../lib/api-activity'
import { clearCache, readCache } from '../lib/query-cache'
import { useApiQuery } from './useApiQuery'

afterEach(() => {
  cleanup()
  clearCache()
  vi.useRealTimers()
})

describe('useApiQuery cache (stale-while-revalidate)', () => {
  it('shows a cached response at once, then replaces it with the fresh one', async () => {
    const first = vi.fn(async () => ['old'])
    const { unmount } = renderHook(() => useApiQuery('products', first, { cacheMaxAgeMs: 60_000 }))
    await waitFor(() => expect(readCache('products', 60_000)).toEqual(['old']))
    unmount()

    let resolve!: (value: string[]) => void
    const second = vi.fn(() => new Promise<string[]>((r) => (resolve = r)))
    const { result } = renderHook(() => useApiQuery('products', second, { cacheMaxAgeMs: 60_000 }))

    // Cached data is shown immediately, but the request still runs.
    expect(result.current.data).toEqual(['old'])
    expect(result.current.loading).toBe(true)
    expect(second).toHaveBeenCalledTimes(1)

    await act(async () => resolve(['fresh']))
    expect(result.current.data).toEqual(['fresh'])
    expect(result.current.loading).toBe(false)
  })

  it('does not cache unless asked to', async () => {
    const { result } = renderHook(() => useApiQuery('bookings', async () => ['mine']))
    await waitFor(() => expect(result.current.data).toEqual(['mine']))
    expect(readCache('bookings', 60_000)).toBeUndefined()
  })

  it('ignores entries older than the allowed age and can be cleared', async () => {
    const { result, unmount } = renderHook(() => useApiQuery('categories', async () => ['a'], { cacheMaxAgeMs: 60_000 }))
    await waitFor(() => expect(result.current.data).toEqual(['a']))
    unmount()
    expect(readCache('categories', 0)).toBeUndefined()
    clearCache()
    expect(readCache('categories', 60_000)).toBeUndefined()
  })
})

describe('slow request tracking', () => {
  it('flags requests that wait longer than the threshold, and clears when they finish', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useSlowRequests())
    const done = trackRequest()
    expect(pendingRequestCount()).toBe(1)
    expect(result.current).toBe(false)

    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS + 10))
    expect(result.current).toBe(true)

    act(() => done())
    expect(result.current).toBe(false)
    expect(pendingRequestCount()).toBe(0)
  })

  it('never flags quick requests', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useSlowRequests())
    const done = trackRequest()
    act(() => vi.advanceTimersByTime(500))
    act(() => done())
    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS))
    expect(result.current).toBe(false)
  })

  it('shows the wake-up notice only while a request is slow', () => {
    vi.useFakeTimers()
    const router = createMemoryRouter([{ element: <RootLayout />, children: [{ path: '/', element: <p>Page</p> }] }])
    render(<RouterProvider router={router} />)
    expect(screen.queryByText(/Waking up the server/)).not.toBeInTheDocument()

    const done = trackRequest()
    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS + 10))
    expect(screen.getByText(/Waking up the server/)).toBeInTheDocument()

    act(() => done())
    expect(screen.queryByText(/Waking up the server/)).not.toBeInTheDocument()
  })
})
