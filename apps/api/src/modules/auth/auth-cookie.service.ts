import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { AUTH_COOKIE_NAME, AUTH_COOKIE_PATH } from './auth.constants.js';

/** Writes and clears the HTTP-only session cookie. */
@Injectable()
export class AuthCookieService {
  private readonly baseOptions: CookieOptions;
  private readonly maxAgeMs: number;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.baseOptions = {
      httpOnly: true,
      secure: config.get('COOKIE_SECURE', { infer: true }),
      sameSite: 'lax',
      path: AUTH_COOKIE_PATH,
    };
    this.maxAgeMs = config.get('JWT_EXPIRES_IN_SECONDS', { infer: true }) * 1000;
  }

  set(res: Response, token: string): void {
    res.cookie(AUTH_COOKIE_NAME, token, {
      ...this.baseOptions,
      maxAge: this.maxAgeMs,
    });
  }

  clear(res: Response): void {
    res.clearCookie(AUTH_COOKIE_NAME, this.baseOptions);
  }
}
