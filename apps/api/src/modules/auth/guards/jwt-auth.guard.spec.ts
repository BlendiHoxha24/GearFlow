import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../../generated/prisma/client.js';
import type { UsersService } from '../../users/users.service.js';
import type { SessionRevocationService } from '../session-revocation.service.js';
import { AUTH_COOKIE_NAME } from '../auth.constants.js';
import type { AuthenticatedRequest } from '../auth.types.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const SECRET = 'unit-test-secret-unit-test-secret-1234567890';

function contextFor(request: Partial<AuthenticatedRequest>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({
    secret: SECRET,
    signOptions: { algorithm: 'HS256', expiresIn: 60 },
    verifyOptions: { algorithms: ['HS256'] },
  });
  const user = {
    id: 'user-1',
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    phone: null,
    role: Role.CUSTOMER,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const users = { findPublicById: vi.fn() };
  const revocations = { isRevoked: vi.fn() };
  const reflector = { getAllAndOverride: vi.fn() };
  let guard: JwtAuthGuard;

  beforeEach(() => {
    vi.resetAllMocks();
    guard = new JwtAuthGuard(
      reflector as unknown as Reflector,
      jwt,
      users as unknown as UsersService,
      revocations as unknown as SessionRevocationService,
    );
  });

  it('allows @Public() routes without a cookie', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    await expect(guard.canActivate(contextFor({ cookies: {} }))).resolves.toBe(
      true,
    );
    expect(users.findPublicById).not.toHaveBeenCalled();
  });

  it('rejects requests without a session cookie', async () => {
    await expect(
      guard.canActivate(contextFor({ cookies: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects tampered or foreign tokens', async () => {
    const foreign = await new JwtService({ secret: 'x'.repeat(40) }).signAsync({
      sub: user.id,
    });

    await expect(
      guard.canActivate(contextFor({ cookies: { [AUTH_COOKIE_NAME]: foreign } })),
    ).rejects.toThrow('Your session is invalid or has expired');
  });

  it('rejects tokens for users that no longer exist', async () => {
    users.findPublicById.mockResolvedValue(null);
    const token = await jwt.signAsync({ sub: user.id, role: user.role }, { jwtid: 'token-1' });

    await expect(
      guard.canActivate(contextFor({ cookies: { [AUTH_COOKIE_NAME]: token } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the current user for a valid token', async () => {
    users.findPublicById.mockResolvedValue(user);
    const token = await jwt.signAsync({ sub: user.id, role: user.role }, { jwtid: 'token-1' });
    const request: Partial<AuthenticatedRequest> = {
      cookies: { [AUTH_COOKIE_NAME]: token },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(users.findPublicById).toHaveBeenCalledWith(user.id);
    expect(request.user).toBe(user);
  });

  it('rejects a token that was revoked by logout', async () => {
    revocations.isRevoked.mockResolvedValue(true);
    users.findPublicById.mockResolvedValue(user);
    const token = await jwt.signAsync({ sub: user.id, role: user.role }, { jwtid: 'token-1' });

    await expect(
      guard.canActivate(contextFor({ cookies: { [AUTH_COOKIE_NAME]: token } })),
    ).rejects.toThrow('Your session is invalid or has expired');
    // Both lookups run in parallel (one round trip); the revocation still wins.
    expect(revocations.isRevoked).toHaveBeenCalledWith('token-1');
  });

  it('rejects a revoked token on public routes too (treated as signed out)', async () => {
    revocations.isRevoked.mockResolvedValue(true);
    users.findPublicById.mockResolvedValue(user);
    const token = await jwt.signAsync({ sub: user.id, role: user.role }, { jwtid: 'token-2' });
    const request: Partial<AuthenticatedRequest> = { cookies: { [AUTH_COOKIE_NAME]: token } };
    reflector.getAllAndOverride.mockReturnValue(true);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('rejects a validly signed token without an ID', async () => {
    users.findPublicById.mockResolvedValue(user);
    const token = await jwt.signAsync({ sub: user.id, role: user.role });

    await expect(
      guard.canActivate(contextFor({ cookies: { [AUTH_COOKIE_NAME]: token } })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('treats a revoked token on a public route as anonymous', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    revocations.isRevoked.mockResolvedValue(true);
    const token = await jwt.signAsync({ sub: user.id, role: user.role }, { jwtid: 'token-1' });
    const request: Partial<AuthenticatedRequest> = { cookies: { [AUTH_COOKIE_NAME]: token } };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });
});
