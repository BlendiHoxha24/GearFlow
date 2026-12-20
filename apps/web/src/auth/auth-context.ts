import { createContext } from 'react'
import type { AuthState, LoginInput, RegisterInput, User } from './types'

export type AuthContextValue = AuthState & {
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  /** Re-checks the session with GET /auth/session. */
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
