import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { PublicUser } from '../users/user.types.js';
import { AuthCookieService } from './auth-cookie.service.js';
import { AUTH_COOKIE_NAME, AUTH_RATE_LIMIT } from './auth.constants.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

export interface UserResponse {
  user: PublicUser;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookieService,
  ) {}

  /** POST /api/v1/auth/register: creates a customer account and starts a session. */
  @Public()
  @Throttle({ default: AUTH_RATE_LIMIT })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponse> {
    const { user, token } = await this.auth.register(dto);
    this.cookies.set(res, token);
    return { user };
  }

  /** POST /api/v1/auth/login */
  @Public()
  @Throttle({ default: AUTH_RATE_LIMIT })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponse> {
    const { user, token } = await this.auth.login(dto);
    this.cookies.set(res, token);
    return { user };
  }

  /**
   * POST /api/v1/auth/logout: revokes the session token on the server and clears
   * the cookie. Safe to call when already logged out.
   */
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token: unknown = req.cookies?.[AUTH_COOKIE_NAME];
    await this.auth.logout(typeof token === 'string' ? token : undefined);
    this.cookies.clear(res);
  }

  /** GET /api/v1/auth/me: the user for the current session, or 401 when signed out. */
  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@CurrentUser() user: PublicUser): UserResponse {
    return { user };
  }

  /**
   * GET /api/v1/auth/session: the user for the current session, or `{ user: null }`
   * when signed out. The web app asks this on every load, where being signed out is
   * a normal state, not an error (browsers log every 4xx as a console error).
   * Separate from /auth/me because the web app and the API deploy independently:
   * changing the /auth/me response breaks web versions that are still being served.
   */
  @Public()
  @Get('session')
  @Header('Cache-Control', 'no-store')
  session(@Req() req: AuthenticatedRequest): { user: PublicUser | null } {
    return { user: req.user ?? null };
  }
}
