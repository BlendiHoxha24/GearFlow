import { ApiError, apiRequest } from '../lib/api'
import type { LoginInput, RegisterInput, User } from './types'

interface UserResponse {
  user: User
}

interface SessionResponse {
  user: User | null
}

/**
 * The signed-in user, or null when signed out (the API answers 200 either way).
 * The web app and the API deploy separately, so an API without /auth/session yet
 * (404) is asked through /auth/me instead; that one answers 401 when signed out.
 */
export async function fetchCurrentUser(signal?: AbortSignal): Promise<User | null> {
  try {
    return (await apiRequest<SessionResponse>('/auth/session', { signal })).user
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error
    return (await apiRequest<SessionResponse>('/auth/me', { signal })).user
  }
}

export async function loginRequest(input: LoginInput): Promise<User> {
  const { user } = await apiRequest<UserResponse>('/auth/login', {
    method: 'POST',
    body: { ...input },
  })
  return user
}

export async function registerRequest(input: RegisterInput): Promise<User> {
  const { user } = await apiRequest<UserResponse>('/auth/register', {
    method: 'POST',
    body: { ...input },
  })
  return user
}

export function logoutRequest(): Promise<void> {
  return apiRequest<void>('/auth/logout', { method: 'POST' })
}
