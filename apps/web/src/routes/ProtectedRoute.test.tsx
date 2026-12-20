import { cleanup, fireEvent, screen } from '@testing-library/react'
import { createAuthValue, renderWithAuth, testUser } from '../test/render-with-auth'
import { GuestRoute, ProtectedRoute } from './ProtectedRoute'

const routes = [
  { path: '/login', element: <p>Login page</p> },
  {
    element: <ProtectedRoute />,
    children: [{ path: '/account', element: <p>Account page</p> }],
  },
  {
    element: <ProtectedRoute roles={['ADMIN']} />,
    children: [{ path: '/admin', element: <p>Admin page</p> }],
  },
]

describe('ProtectedRoute', () => {
  afterEach(cleanup)

  it('shows a loading state while the session is being checked', () => {
    renderWithAuth(routes, createAuthValue({ status: 'loading', user: null }), ['/account'])
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session')
  })

  it('redirects signed-out users to /login and remembers where they were going', () => {
    const { router } = renderWithAuth(
      routes,
      createAuthValue({ status: 'unauthenticated', user: null }),
      ['/account?tab=profile'],
    )

    expect(screen.getByText('Login page')).toBeTruthy()
    expect(router.state.location.state).toEqual({ from: '/account?tab=profile' })
  })

  it('offers a retry instead of the sign-in page when the session could not be checked', () => {
    const auth = createAuthValue({ status: 'unauthenticated', user: null, unverified: true })
    renderWithAuth(routes, auth, ['/account'])

    expect(screen.queryByText('Login page')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: /can’t reach GearFlow/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(auth.refresh).toHaveBeenCalled()
  })

  it('renders the page for signed-in users', () => {
    renderWithAuth(routes, createAuthValue({ status: 'authenticated', user: testUser }), [
      '/account',
    ])
    expect(screen.getByText('Account page')).toBeTruthy()
  })

  it('blocks users without the required role', () => {
    renderWithAuth(routes, createAuthValue({ status: 'authenticated', user: testUser }), [
      '/admin',
    ])
    expect(screen.queryByText('Admin page')).toBeNull()
    expect(screen.getByText('You don’t have access to this page')).toBeTruthy()
  })

  it('allows users with the required role', () => {
    renderWithAuth(
      routes,
      createAuthValue({ status: 'authenticated', user: { ...testUser, role: 'ADMIN' } }),
      ['/admin'],
    )
    expect(screen.getByText('Admin page')).toBeTruthy()
  })
})

describe('GuestRoute', () => {
  afterEach(cleanup)

  const guestRoutes = [
    { path: '/account', element: <p>Account page</p> },
    { element: <GuestRoute />, children: [{ path: '/login', element: <p>Login form</p> }] },
  ]

  it('shows guest pages to signed-out users', () => {
    renderWithAuth(guestRoutes, createAuthValue({ status: 'unauthenticated', user: null }), [
      '/login',
    ])
    expect(screen.getByText('Login form')).toBeTruthy()
  })

  it('sends signed-in users to their account', () => {
    renderWithAuth(guestRoutes, createAuthValue({ status: 'authenticated', user: testUser }), [
      '/login',
    ])
    expect(screen.getByText('Account page')).toBeTruthy()
  })
})
