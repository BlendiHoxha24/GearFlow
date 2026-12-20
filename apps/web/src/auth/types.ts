export type Role = 'CUSTOMER' | 'ADMIN'

/** User as returned by the API. Never contains credentials. */
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  phone: string | null
  role: Role
  createdAt: string
  updatedAt: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  email: string
  password: string
  firstName: string
  lastName: string
  phone?: string
}

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'authenticated'; user: User }
  /** `unverified`: the server could not be asked, so the visitor may well be signed in. */
  | { status: 'unauthenticated'; user: null; unverified?: boolean }
