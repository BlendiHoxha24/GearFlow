import { apiRequest } from '../lib/api'
import type { LoginInput, RegisterInput, User } from './types'

interface UserResponse {
  user: User
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<User> {
  const { user } = await apiRequest<UserResponse>('/auth/me', { signal })
  return user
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
