import type { Request } from 'express';
import type { Role } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';

export interface JwtPayload {
  /** User ID */
  sub: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}
