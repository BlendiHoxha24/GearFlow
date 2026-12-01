import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { AuthContext, type AuthContextValue } from '../auth/auth-context'
import type { AuthState, User } from '../auth/types'

export const testUser: User = {
  id: 'user-1',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  phone: null,
  role: 'CUSTOMER',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

export function createAuthValue(
  state: AuthState,
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    ...state,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  } as AuthContextValue
}

/** Renders routes inside a memory router with a controlled auth context. */
export function renderWithAuth(
  routes: RouteObject[],
  auth: AuthContextValue,
  initialEntries: Array<string | { pathname: string; state?: unknown }> = ['/'],
) {
  const router = createMemoryRouter(routes, { initialEntries })
  const utils = render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return { ...utils, router }
}
