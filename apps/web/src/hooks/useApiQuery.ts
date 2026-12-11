import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { ApiError } from '../lib/api'
import { readCache, writeCache } from '../lib/query-cache'

export interface ApiQuery<T> {
  /** Latest successful data (kept while a new request is loading). */
  data: T | undefined
  error: ApiError | undefined
  loading: boolean
  reload: () => void
}

function toApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError('Something went wrong. Please try again.', 0)
}

export interface ApiQueryOptions {
  /**
   * Stale-while-revalidate for data that is the same for every visitor (the
   * catalogue): a response for the same key, at most this old, is shown at once
   * while the request runs again; the fresh response then replaces it.
   * The cache is cleared when the signed-in user changes.
   */
  cacheMaxAgeMs?: number
}

/**
 * Loads data from the API whenever `key` changes. Earlier requests are aborted
 * so a slow response can never overwrite a newer one.
 *
 * @param key  Anything that identifies the request (e.g. a serialized query).
 */
export function useApiQuery<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  options: ApiQueryOptions = {},
): ApiQuery<T> {
  const { cacheMaxAgeMs } = options
  const [reloadCount, setReloadCount] = useState(0)
  const requestKey = `${key}#${reloadCount}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: ApiError }>({
    key: '',
  })

  const run = useEffectEvent((signal: AbortSignal) => fetcher(signal))

  useEffect(() => {
    const controller = new AbortController()
    run(controller.signal).then(
      (data) => {
        if (cacheMaxAgeMs) writeCache(key, data)
        setResult({ key: requestKey, data })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        setResult((prev) => ({ key: requestKey, data: prev.data, error: toApiError(error) }))
      },
    )
    return () => controller.abort()
    // key and cacheMaxAgeMs are part of requestKey's identity for this purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])
  const loading = result.key !== requestKey
  // While loading a different key, show its cached response (if any) instead of
  // the previous key's data.
  const cached = loading && cacheMaxAgeMs ? readCache<T>(key, cacheMaxAgeMs) : undefined

  return {
    data: cached ?? result.data,
    error: loading ? undefined : result.error,
    loading,
    reload,
  }
}
