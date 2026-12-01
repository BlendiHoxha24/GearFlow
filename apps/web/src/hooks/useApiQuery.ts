import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { ApiError } from '../lib/api'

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

/**
 * Loads data from the API whenever `key` changes. Earlier requests are aborted
 * so a slow response can never overwrite a newer one.
 *
 * @param key  Anything that identifies the request (e.g. a serialized query).
 */
export function useApiQuery<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
): ApiQuery<T> {
  const [reloadCount, setReloadCount] = useState(0)
  const requestKey = `${key}#${reloadCount}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: ApiError }>({
    key: '',
  })

  const run = useEffectEvent((signal: AbortSignal) => fetcher(signal))

  useEffect(() => {
    const controller = new AbortController()
    run(controller.signal).then(
      (data) => setResult({ key: requestKey, data }),
      (error: unknown) => {
        if (controller.signal.aborted) return
        setResult((prev) => ({ key: requestKey, data: prev.data, error: toApiError(error) }))
      },
    )
    return () => controller.abort()
  }, [requestKey])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])
  const loading = result.key !== requestKey

  return {
    data: result.data,
    error: loading ? undefined : result.error,
    loading,
    reload,
  }
}
