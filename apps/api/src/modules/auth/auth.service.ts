import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';
import { UsersService } from '../users/users.service.js';
import type { AuthResult, JwtPayload, VerifiedJwtPayload } from './auth.types.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { SessionRevocationService } from './session-revocation.service.js';

export const EMAIL_TAKEN_MESSAGE = 'An account with this email already exists';
export const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly revocations: SessionRevocationService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    if (await this.users.emailExists(dto.email)) {
      throw new ConflictException(EMAIL_TAKEN_MESSAGE);
    }

    const passwordHash = await this.passwords.hash(dto.password);

    let user: PublicUser;
    try {
      user = await this.users.create({
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
      });
    } catch (error) {
      // Two sign-ups with the same email at the same moment: the unique index rejects the second one.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(EMAIL_TAKEN_MESSAGE);
      }
      throw error;
    }

    return { user, token: await this.signToken(user) };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const credentials = await this.users.findCredentialsByEmail(dto.email);

    const valid = credentials?.passwordHash
      ? await this.passwords.verify(credentials.passwordHash, dto.password)
      : await this.passwords.verifyDummy(dto.password);

    if (!credentials || !valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const user = await this.users.findPublicById(credentials.id);
    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return { user, token: await this.signToken(user) };
  }

  /**
   * Revokes the session token so it can never be used again, even if it was
   * copied before logout. Invalid or expired tokens need no revocation. A
   * database failure is logged but never stops the cookie from being cleared.
   */
  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    let payload: VerifiedJwtPayload;
    try {
      payload = await this.jwt.verifyAsync<VerifiedJwtPayload>(token);
    } catch {
      return;
    }
    if (typeof payload.jti !== 'string' || typeof payload.exp !== 'number') return;
    try {
      await this.revocations.revoke(payload.jti, new Date(payload.exp * 1000));
    } catch (error) {
      this.logger.error(`Could not revoke session ${payload.jti}: ${(error as Error).message}`);
    }
  }

  private signToken(user: Pick<PublicUser, 'id' | 'role'>): Promise<string> {
    const payload: JwtPayload = { sub: user.id, role: user.role };
    // A unique ID per token lets logout revoke this session on the server.
    return this.jwt.signAsync(payload, { jwtid: randomUUID() });
  }
}
