import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma, Role } from '../../generated/prisma/client.js';
import type { PublicUser } from '../users/user.types.js';
import { UsersService } from '../users/users.service.js';
import {
  AuthService,
  EMAIL_TAKEN_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
} from './auth.service.js';
import { PasswordService } from './password.service.js';
import { SessionRevocationService } from './session-revocation.service.js';

const user: PublicUser = {
  id: '01936f3c-7a2b-7c4d-9e8f-0a1b2c3d4e5f',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  phone: null,
  role: Role.CUSTOMER,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

describe('AuthService', () => {
  const users = {
    emailExists: vi.fn(),
    create: vi.fn(),
    findCredentialsByEmail: vi.fn(),
    findPublicById: vi.fn(),
  };
  const passwords = {
    hash: vi.fn(),
    verify: vi.fn(),
    verifyDummy: vi.fn(),
  };
  const jwt = { signAsync: vi.fn(), verifyAsync: vi.fn() };
  const revocations = { revoke: vi.fn(), isRevoked: vi.fn() };
  let service: AuthService;

  beforeEach(async () => {
    vi.resetAllMocks();
    passwords.hash.mockResolvedValue('$argon2id$hashed');
    passwords.verifyDummy.mockResolvedValue(false);
    jwt.signAsync.mockResolvedValue('signed.jwt.token');

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: PasswordService, useValue: passwords },
        { provide: JwtService, useValue: jwt },
        { provide: SessionRevocationService, useValue: revocations },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    const dto = {
      email: 'ada@example.com',
      password: 'analytical1',
      firstName: 'Ada',
      lastName: 'Lovelace',
    };

    it('hashes the password, creates a customer and returns a token', async () => {
      users.emailExists.mockResolvedValue(false);
      users.create.mockResolvedValue(user);

      const result = await service.register(dto);

      expect(passwords.hash).toHaveBeenCalledWith('analytical1');
      expect(users.create).toHaveBeenCalledWith({
        email: 'ada@example.com',
        passwordHash: '$argon2id$hashed',
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: undefined,
      });
      expect(jwt.signAsync).toHaveBeenCalledWith(
        { sub: user.id, role: Role.CUSTOMER },
        { jwtid: expect.stringMatching(/^[0-9a-f-]{36}$/) },
      );
      expect(result).toEqual({ user, token: 'signed.jwt.token' });
    });

    it('never returns the password or its hash', async () => {
      users.emailExists.mockResolvedValue(false);
      users.create.mockResolvedValue(user);

      const result = await service.register(dto);
      const serialized = JSON.stringify(result);

      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('$argon2id$hashed');
      expect(serialized).not.toContain('analytical1');
    });

    it('rejects an email that is already registered', async () => {
      users.emailExists.mockResolvedValue(true);

      await expect(service.register(dto)).rejects.toThrow(
        new ConflictException(EMAIL_TAKEN_MESSAGE),
      );
      expect(passwords.hash).not.toHaveBeenCalled();
      expect(users.create).not.toHaveBeenCalled();
    });

    it('maps a unique-constraint race to a conflict', async () => {
      users.emailExists.mockResolvedValue(false);
      users.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rethrows unexpected errors', async () => {
      users.emailExists.mockResolvedValue(false);
      users.create.mockRejectedValue(new Error('boom'));

      await expect(service.register(dto)).rejects.toThrow('boom');
    });
  });

  describe('login', () => {
    const dto = { email: 'ada@example.com', password: 'analytical1' };
    const credentials = {
      id: user.id,
      role: Role.CUSTOMER,
      passwordHash: '$argon2id$stored',
    };

    it('returns the user and a token for valid credentials', async () => {
      users.findCredentialsByEmail.mockResolvedValue(credentials);
      passwords.verify.mockResolvedValue(true);
      users.findPublicById.mockResolvedValue(user);

      await expect(service.login(dto)).resolves.toEqual({
        user,
        token: 'signed.jwt.token',
      });
      expect(passwords.verify).toHaveBeenCalledWith(
        '$argon2id$stored',
        'analytical1',
      );
    });

    it('rejects a wrong password', async () => {
      users.findCredentialsByEmail.mockResolvedValue(credentials);
      passwords.verify.mockResolvedValue(false);

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
      );
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('rejects an unknown email with the same message, after a dummy verification', async () => {
      users.findCredentialsByEmail.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE),
      );
      expect(passwords.verifyDummy).toHaveBeenCalledWith('analytical1');
    });

    it('rejects accounts without a password', async () => {
      users.findCredentialsByEmail.mockResolvedValue({
        ...credentials,
        passwordHash: null,
      });

      await expect(service.login(dto)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(passwords.verify).not.toHaveBeenCalled();
      expect(passwords.verifyDummy).toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes a valid token until it would expire', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: user.id, role: 'CUSTOMER', jti: 'token-1', exp: 1_900_000_000 });

      await service.logout('valid.jwt');

      expect(revocations.revoke).toHaveBeenCalledWith('token-1', new Date(1_900_000_000 * 1000));
    });

    it('does nothing for missing, invalid or expired tokens', async () => {
      await service.logout(undefined);
      jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
      await service.logout('expired.jwt');

      expect(revocations.revoke).not.toHaveBeenCalled();
    });

    it('never fails a logout when the database is unavailable', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: user.id, role: 'CUSTOMER', jti: 'token-1', exp: 1_900_000_000 });
      revocations.revoke.mockRejectedValue(new Error('ECONNREFUSED'));
      vi.spyOn((service as unknown as { logger: { error: () => void } }).logger, 'error').mockImplementation(
        () => undefined,
      );

      await expect(service.logout('valid.jwt')).resolves.toBeUndefined();
    });
  });
});
