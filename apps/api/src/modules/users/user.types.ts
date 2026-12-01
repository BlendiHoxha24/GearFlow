import type { Prisma, Role } from '../../generated/prisma/client.js';

/**
 * Fields of a user that are safe to expose to clients.
 * The password hash is deliberately excluded and must never be selected here.
 */
export const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

export interface UserCredentials {
  id: string;
  role: Role;
  passwordHash: string | null;
}
