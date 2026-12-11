import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { PublicUser } from '../../users/user.types.js';
import { UsersService } from '../../users/users.service.js';
import { AUTH_COOKIE_NAME } from '../auth.constants.js';
import type { AuthenticatedRequest, VerifiedJwtPayload } from '../auth.types.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { SessionRevocationService } from '../session-revocation.service.js';

/**
 * Global guard: every route requires a valid session cookie unless marked @Public().
 *
 * On @Public() routes a valid session is still recognised (so the route can
 * adapt, e.g. admins seeing inactive products), but a missing or invalid one
 * is never an error.
 *
 * The user is reloaded from the database on each authenticated request, so
 * deleted accounts and role changes take effect immediately, and tokens revoked
 * by logout are rejected.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly revocations: SessionRevocationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token: unknown = request.cookies?.[AUTH_COOKIE_NAME];
    const hasToken = typeof token === 'string' && token.length > 0;

    if (isPublic) {
      if (hasToken) {
        request.user = (await this.resolveUser(token).catch(() => null)) ?? undefined;
      }
      return true;
    }

    if (!hasToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const user = await this.resolveUser(token);
    if (!user) {
      throw new UnauthorizedException('Your session is invalid or has expired');
    }

    request.user = user;
    return true;
  }

  /** Returns the user for a valid token, or null for an invalid, expired or revoked token. */
  private async resolveUser(token: string): Promise<PublicUser | null> {
    let payload: VerifiedJwtPayload;
    try {
      payload = await this.jwt.verifyAsync<VerifiedJwtPayload>(token);
    } catch {
      return null;
    }
    // Every token GearFlow issues has an ID; one without can't be revoked, so refuse it.
    if (typeof payload.jti !== 'string' || payload.jti.length === 0) return null;
    // Independent lookups, run in parallel: one database round trip on every request.
    const [revoked, user] = await Promise.all([
      this.revocations.isRevoked(payload.jti),
      this.users.findPublicById(payload.sub),
    ]);
    return revoked ? null : user;
  }
}
