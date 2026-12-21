import { trackRequest } from './api-activity'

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

const RECORD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * A record id for a request path. An address with a malformed id (a mistyped or
 * cut-off link) is treated as "not found" without asking the server, which would
 * answer with a technical validation message.
 */
export function recordId(value: string): string {
  if (!RECORD_ID.test(value)) throw new ApiError(FALLBACK_MESSAGES[404], 404)
  return encodeURIComponent(value)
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
 * Statuses a proxy returns while the API is starting (free hosting puts it to
 * sleep when idle). Safe GET requests are retried a few times instead of failing,
 * but only when the response did not come from the API itself.
 */
const RETRYABLE_STATUSES = new Set([502, 503, 504])
export const RETRY_DELAYS_MS = [2_000, 4_000, 8_000]

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

type Listener = () => void
const sessionListeners = new Set<Listener>()

/** Calls `listener` when the API answers 401 to a signed-in request, e.g. after the session expired. */
export function onSessionRejected(listener: Listener): () => void {
  sessionListeners.add(listener)
  return () => sessionListeners.delete(listener)
}

type RequestOptions = { method?: string; body?: JsonBody | FormData; signal?: AbortSignal }

/**
 * Sends a request to the GearFlow API. Cookies are always included so the
 * HTTP-only session cookie travels with every request. Long waits (including
 * retries while the API wakes up) are reported to api-activity.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const done = trackRequest()
  try {
    return await send<T>(path, options, 0)
  } finally {
    done()
  }
}

async function send<T>(path: string, options: RequestOptions, attempt: number): Promise<T> {
  const isForm = options.body instanceof FormData
  const method = options.method ?? 'GET'
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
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

  const isJson = res.headers.get('content-type')?.includes('application/json')

  // A non-JSON 502/503/504 comes from a proxy, not from the API: the API is probably
  // starting up. JSON errors are real answers from the API and are never retried.
  if (method === 'GET' && !isJson && RETRYABLE_STATUSES.has(res.status) && attempt < RETRY_DELAYS_MS.length) {
    await wait(RETRY_DELAYS_MS[attempt], options.signal)
    return send<T>(path, options, attempt + 1)
  }

  if (res.status === 204) return undefined as T

  const data: unknown = isJson ? await res.json().catch(() => null) : null

  if (!res.ok) {
    // /auth/* answers 401 for wrong passwords and its own session check.
    if (res.status === 401 && !path.startsWith('/auth/')) sessionListeners.forEach((listener) => listener())
    const body = (data ?? {}) as ErrorBody
    const serverMessage = Array.isArray(body.message)
      ? body.message.join('. ')
      : body.message
    // The Vite dev proxy answers 500/502 with no JSON when the API is down.
    const message =
      // The API's own 500 text ("Internal server error") says nothing useful to people.
      (isJson && res.status !== 500 && serverMessage) ||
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
