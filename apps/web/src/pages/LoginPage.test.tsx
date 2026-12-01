import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../lib/api'
import { createAuthValue, renderWithAuth, testUser } from '../test/render-with-auth'
import { LoginPage } from './LoginPage'

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/account', element: <p>Account page</p> },
  { path: '/bookings', element: <p>Bookings page</p> },
]

function setup(login = vi.fn(), initialEntry: Parameters<typeof renderWithAuth>[2] = ['/login']) {
  const auth = createAuthValue({ status: 'unauthenticated', user: null }, { login })
  const user = userEvent.setup()
  const utils = renderWithAuth(routes, auth, initialEntry)
  return { ...utils, user, login }
}

describe('LoginPage', () => {
  afterEach(cleanup)

  it('validates the form before calling the API', async () => {
    const { user, login } = setup()

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Email is required')).toBeTruthy()
    expect(screen.getByText('Password is required')).toBeTruthy()
    expect(login).not.toHaveBeenCalled()
  })

  it('signs in and redirects to the account page', async () => {
    const login = vi.fn().mockResolvedValue(testUser)
    const { user } = setup(login)

    await user.type(screen.getByLabelText('Email'), ' ada@example.com ')
    await user.type(screen.getByLabelText('Password'), 'analytical1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'analytical1' })
    expect(await screen.findByText('Account page')).toBeTruthy()
  })

  it('returns to the originally requested page after signing in', async () => {
    const login = vi.fn().mockResolvedValue(testUser)
    const { user } = setup(login, [{ pathname: '/login', state: { from: '/bookings' } }])

    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'analytical1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Bookings page')).toBeTruthy()
  })

  it('shows the API error and clears the password on failure', async () => {
    const login = vi
      .fn()
      .mockRejectedValue(new ApiError('Invalid email or password', 401))
    const { user } = setup(login)

    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-pass1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    await waitFor(() => expect(screen.getByLabelText('Password')).toHaveValue(''))
  })

  it('disables the submit button while signing in', async () => {
    let resolveLogin: (value: unknown) => void = () => undefined
    const login = vi.fn(
      () => new Promise((resolve) => {
        resolveLogin = resolve
      }),
    )
    const { user } = setup(login)

    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'analytical1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByRole('button', { name: /Signing in/ })).toBeDisabled()
    resolveLogin(testUser)
    expect(await screen.findByText('Account page')).toBeTruthy()
  })
})
