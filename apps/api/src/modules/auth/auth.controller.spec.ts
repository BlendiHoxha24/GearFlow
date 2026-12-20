import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { Role } from '../../generated/prisma/client.js';
import { AuthCookieService } from './auth-cookie.service.js';
import { AUTH_COOKIE_NAME } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { IS_PUBLIC_KEY } from './decorators/public.decorator.js';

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

describe('AuthController', () => {
  const auth = { register: vi.fn(), login: vi.fn(), logout: vi.fn() };
  const res = { cookie: vi.fn(), clearCookie: vi.fn() };
  let controller: AuthController;

  beforeEach(async () => {
    vi.resetAllMocks();
    const config = {
      get: (key: string) =>
        ({ COOKIE_SECURE: true, JWT_EXPIRES_IN_SECONDS: 3600 })[key],
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthCookieService,
        { provide: AuthService, useValue: auth },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    controller = moduleRef.get(AuthController);
  });

  const expectedCookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/api',
  };

  it('login sets an HTTP-only session cookie and returns only the user', async () => {
    auth.login.mockResolvedValue({ user, token: 'jwt-token' });

    const body = await controller.login(
      { email: user.email, password: 'analytical1' },
      res as unknown as Response,
    );

    expect(body).toEqual({ user });
    expect(JSON.stringify(body)).not.toContain('jwt-token');
    expect(res.cookie).toHaveBeenCalledWith(AUTH_COOKIE_NAME, 'jwt-token', {
      ...expectedCookieOptions,
      maxAge: 3_600_000,
    });
  });

  it('register sets the session cookie', async () => {
    auth.register.mockResolvedValue({ user, token: 'jwt-token' });

    await controller.register(
      {
        email: user.email,
        password: 'analytical1',
        firstName: 'Ada',
        lastName: 'Lovelace',
      },
      res as unknown as Response,
    );

    expect(res.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      'jwt-token',
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('logout revokes the session token and clears the cookie with matching options', async () => {
    auth.logout.mockResolvedValue(undefined);
    await controller.logout(
      { cookies: { [AUTH_COOKIE_NAME]: 'jwt-token' } } as unknown as Request,
      res as unknown as Response,
    );

    expect(auth.logout).toHaveBeenCalledWith('jwt-token');

    expect(res.clearCookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      expectedCookieOptions,
    );
  });

  it('me returns the current user', () => {
    expect(controller.me(user)).toEqual({ user });
  });

  it('session returns the current user', () => {
    expect(controller.session({ user } as never)).toEqual({ user });
  });

  it('session reports a signed-out visitor as { user: null } (not an error)', () => {
    expect(controller.session({} as never)).toEqual({ user: null });
  });

  it('only session is public: me still answers 401 when signed out', () => {
    const isPublic = (method: 'me' | 'session') =>
      new Reflector().get<boolean | undefined>(
        IS_PUBLIC_KEY,
        Object.getOwnPropertyDescriptor(AuthController.prototype, method)
          ?.value as () => unknown,
      );
    expect(isPublic('session')).toBe(true);
    expect(isPublic('me')).toBeUndefined();
  });
});
