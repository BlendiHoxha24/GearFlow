import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, onSessionRejected } from '../lib/api'
import { clearCache } from '../lib/query-cache'
import { AuthContext, type AuthContextValue } from './auth-context'
import {
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from './auth-api'
import type { AuthState, LoginInput, RegisterInput } from './types'

/**
 * Holds the signed-in user. On load it asks GET /auth/session whether the HTTP-only
 * session cookie is valid. The token itself is never readable from JavaScript.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  const checkSession = useCallback(async (signal?: AbortSignal) => {
    try {
      const user = await fetchCurrentUser(signal)
      setState(user ? { status: 'authenticated', user } : { status: 'unauthenticated', user: null })
    } catch (error) {
      if (signal?.aborted) return
      const sessionRejected = error instanceof ApiError && error.status === 401
      if (!sessionRejected) {
        console.warn('Could not verify the session:', error)
      }
      // A 401 ends the session. Other failures (offline, API restarting) only
      // matter for the first check; afterwards the current state is kept.
      setState((prev) => {
        if (sessionRejected) return { status: 'unauthenticated', user: null }
        return prev.status === 'loading' ? { status: 'unauthenticated', user: null, unverified: true } : prev
      })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => void checkSession(controller.signal), 0)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [checkSession])

  // Re-check when the tab regains focus, so an expired session or a sign-out in
  // another tab is picked up without a reload.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible') void checkSession()
    }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [checkSession])

  // A request refused with 401 means the session ended while a page was open:
  // checking it sends the user to the sign-in page, and back afterwards.
  useEffect(() => onSessionRejected(() => void checkSession()), [checkSession])

  // Cached catalogue responses depend on who is signed in (admins also see
  // inactive products), so they are dropped whenever the identity changes.
  const identity = state.status === 'authenticated' ? `${state.user.id}:${state.user.role}` : state.status
  useEffect(() => {
    clearCache()
  }, [identity])

  const login = useCallback(async (input: LoginInput) => {
    const user = await loginRequest(input)
    setState({ status: 'authenticated', user })
    return user
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const user = await registerRequest(input)
    setState({ status: 'authenticated', user })
    return user
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest()
    setState({ status: 'unauthenticated', user: null })
  }, [])

  /** Asks the server again, e.g. after the first check failed because it was unreachable. */
  const refresh = useCallback(() => {
    setState((prev) => (prev.status === 'authenticated' ? prev : { status: 'loading', user: null }))
    return checkSession()
  }, [checkSession])

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout, refresh }),
    [state, login, register, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
