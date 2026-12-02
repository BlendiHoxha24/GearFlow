import type { Request } from 'express';
import type { Role } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';

export interface JwtPayload {
  /** User ID */
  sub: string;
  role: Role;
}

/** Claims present on a verified token (added by the JWT library on signing). */
export interface VerifiedJwtPayload extends JwtPayload {
  /** Unique token ID, used for server-side logout (revocation). */
  jti: string;
  /** Expiry (seconds since epoch). */
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}
