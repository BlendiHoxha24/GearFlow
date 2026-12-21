import { ApiError, apiRequest, recordId } from './api'

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('apiRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('always sends cookies and JSON headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await apiRequest('/auth/login', { method: 'POST', body: { email: 'a@b.co' } })

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{"email":"a@b.co"}',
      signal: undefined,
    })
  })

  it('returns undefined for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    await expect(apiRequest('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
  })

  it('exposes the server message and field errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          statusCode: 400,
          message: 'Validation failed',
          errors: { email: ['Enter a valid email address'] },
        }),
      ),
    )

    const error = await apiRequest('/auth/register').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      message: 'Validation failed',
      fieldErrors: { email: ['Enter a valid email address'] },
    })
  })

  it('uses a friendly fallback when the response is not JSON (e.g. API down behind the proxy)', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 502 })))

    // GET requests are retried first (the API may be waking up); then the friendly message is shown.
    const result = apiRequest('/auth/me').catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(14_000)
    expect(await result).toMatchObject({
      status: 502,
      message: 'The GearFlow server is not responding. Please try again shortly.',
    })
    vi.useRealTimers()
  })

  it('turns network failures into a status-0 ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = (await apiRequest('/auth/me').catch((e: unknown) => e)) as ApiError
    expect(error.isNetworkError).toBe(true)
    expect(error.message).toMatch(/Can't reach the GearFlow server/)
  })
})

describe('apiRequest while the API is waking up', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('retries GET requests that a proxy answered with 502/503/504', async () => {
    vi.useFakeTimers()
    const responses = [
      new Response('', { status: 504 }),
      new Response('', { status: 502 }),
      Response.json({ ok: true }),
    ]
    const fetchMock = vi.fn(async () => responses.shift()!)
    vi.stubGlobal('fetch', fetchMock)

    const result = apiRequest<{ ok: boolean }>('/products')
    await vi.advanceTimersByTimeAsync(2_000 + 4_000)

    await expect(result).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('gives up after a few attempts', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = apiRequest('/products').catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(2_000 + 4_000 + 8_000)

    expect(await result).toMatchObject({ status: 503 })
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('never retries requests that change data, such as sign-in', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 504 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(apiRequest('/auth/login', { method: 'POST', body: { email: 'a@b.co' } })).rejects.toMatchObject({
      status: 504,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

it('does not retry errors returned by the API itself (JSON), e.g. database unavailable', async () => {
  const fetchMock = vi.fn(async () => Response.json({ message: 'The service is temporarily unavailable.' }, { status: 503 }))
  vi.stubGlobal('fetch', fetchMock)
  await expect(apiRequest('/products')).rejects.toMatchObject({ status: 503 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  vi.unstubAllGlobals()
})

describe('recordId', () => {
  it('accepts record ids', () => {
    expect(recordId('01A298C7-73bb-7079-8fe6-9126fd6716c8')).toBe('01A298C7-73bb-7079-8fe6-9126fd6716c8')
  })

  it('treats a malformed id as not found', () => {
    for (const bad of ['not-an-id', '01a298c7-73bb-7079-8fe6', '../admin', '']) {
      expect(() => recordId(bad)).toThrow(expect.objectContaining({ status: 404 }))
    }
  })
})
