import { cleanup, render, screen } from '@testing-library/react'
import { apiRequest } from '../lib/api'
import { json, mockFetch } from '../test/fetch-mock'
import { testUser } from '../test/render-with-auth'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

function Status() {
  const auth = useAuth()
  return <p>{auth.status === 'authenticated' ? `signed in as ${auth.user.email}` : auth.status}</p>
}

describe('AuthProvider', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('treats { user: null } from GET /auth/session as signed out (no error response)', async () => {
    mockFetch({ 'GET /api/v1/auth/session': () => json(200, { user: null }) })
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    )
    expect(await screen.findByText('unauthenticated')).toBeInTheDocument()
  })

  it('recognises a signed-in user', async () => {
    mockFetch({ 'GET /api/v1/auth/session': () => json(200, { user: testUser }) })
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    )
    expect(await screen.findByText(`signed in as ${testUser.email}`)).toBeInTheDocument()
  })

  it('signs out when another request is refused because the session expired', async () => {
    let user: typeof testUser | null = testUser
    mockFetch({
      'GET /api/v1/auth/session': () => json(200, { user }),
      'GET /api/v1/bookings': () => json(401, { message: 'Authentication required' }),
    })
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    )
    await screen.findByText(`signed in as ${testUser.email}`)
    user = null
    await expect(apiRequest('/bookings')).rejects.toThrow()
    expect(await screen.findByText('unauthenticated')).toBeInTheDocument()
  })

  describe('with an API that has no /auth/session yet', () => {
    const noSession = { 'GET /api/v1/auth/session': () => json(404, { message: 'Not found' }) }

    it('falls back to /auth/me for a signed-in user', async () => {
      mockFetch({ ...noSession, 'GET /api/v1/auth/me': () => json(200, { user: testUser }) })
      render(
        <AuthProvider>
          <Status />
        </AuthProvider>,
      )
      expect(await screen.findByText(`signed in as ${testUser.email}`)).toBeInTheDocument()
    })

    it('treats a 401 from /auth/me as signed out', async () => {
      mockFetch({ ...noSession, 'GET /api/v1/auth/me': () => json(401, { message: 'Authentication required' }) })
      render(
        <AuthProvider>
          <Status />
        </AuthProvider>,
      )
      expect(await screen.findByText('unauthenticated')).toBeInTheDocument()
    })
  })
})
