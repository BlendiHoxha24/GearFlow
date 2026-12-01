const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(
  /\/$/,
  '',
)

export type FieldErrors = Record<string, string[]>

/** Error thrown for any failed API request (HTTP error or network failure). */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors
  /** Machine-readable error code from the API, e.g. INSTRUMENT_DECLINED. */
  readonly code?: string

  constructor(message: string, status: number, fieldErrors: FieldErrors = {}, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.code = code
  }

  /** True when the request never reached the server (offline, API down, CORS). */
  get isNetworkError(): boolean {
    return this.status === 0
  }
}

interface ErrorBody {
  message?: string | string[]
  errors?: FieldErrors
  code?: string
}

const FALLBACK_MESSAGES: Record<number, string> = {
  401: 'Please sign in to continue.',
  403: 'You do not have permission to do that.',
  404: 'The requested item could not be found.',
  413: 'The file is too large.',
  429: 'Too many attempts. Please wait a minute and try again.',
  500: 'Something went wrong on our side. Please try again.',
  502: 'The GearFlow server is not responding. Please try again shortly.',
  503: 'The service is temporarily unavailable. Please try again later.',
}

type JsonBody = Record<string, unknown>

export type QueryParams = Record<string, string | number | undefined | null>

/** Builds "?a=1&b=x" from defined, non-empty values (or "" when nothing is set). */
export function toQueryString(params: QueryParams): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

/**
 * Resolves a server file path such as "/uploads/products/a.jpg". In development
 * it is served through the Vite proxy; when VITE_API_BASE_URL points to another
 * origin, files are loaded from that origin.
 */
export function assetUrl(path: string): string {
  const absolute = /^https?:\/\//
  if (absolute.test(path)) return path
  return absolute.test(API_BASE_URL) ? new URL(path, API_BASE_URL).toString() : path
}

/**
 * Sends a request to the GearFlow API. Cookies are always included so the
 * HTTP-only session cookie travels with every request.
 */
export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: JsonBody | FormData; signal?: AbortSignal } = {},
): Promise<T> {
  const isForm = options.body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        // For FormData the browser sets the multipart boundary itself.
        ...(options.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: isForm ? (options.body as FormData) : options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(
      "Can't reach the GearFlow server. Check your connection and try again.",
      0,
    )
  }

  if (res.status === 204) return undefined as T

  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data: unknown = isJson ? await res.json().catch(() => null) : null

  if (!res.ok) {
    const body = (data ?? {}) as ErrorBody
    const serverMessage = Array.isArray(body.message)
      ? body.message.join('. ')
      : body.message
    // The Vite dev proxy answers 500/502 with no JSON when the API is down.
    const message =
      (isJson && serverMessage) ||
      FALLBACK_MESSAGES[res.status] ||
      `Request failed (${res.status})`
    throw new ApiError(message, res.status, body.errors ?? {}, typeof body.code === 'string' ? body.code : undefined)
  }

  return data as T
}

// --- Health -------------------------------------------------

export interface HealthReport {
  status: 'ok' | 'degraded'
  service: string
  timestamp: string
  uptimeSeconds: number
  checks: {
    database: {
      status: 'up' | 'down'
      latencyMs?: number
      error?: string
    }
  }
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthReport> {
  return apiRequest<HealthReport>('/health', { signal })
}
