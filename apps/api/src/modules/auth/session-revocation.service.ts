import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

/**
 * Server-side logout for stateless JWT sessions. Every token carries a unique
 * `jti`; logging out records it until the token's own expiry, and the auth
 * guard rejects recorded IDs. Revocation is per session: other devices stay
 * signed in.
 */
@Injectable()
export class SessionRevocationService {
  private readonly logger = new Logger(SessionRevocationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async isRevoked(jti: string): Promise<boolean> {
    const found = await this.prisma.revokedToken.findUnique({
      where: { jti },
      select: { jti: true },
    });
    return found !== null;
  }

  /**
   * Revokes a token until `expiresAt`. Idempotent (a repeated logout is fine) and
   * prunes rows whose tokens have expired anyway, keeping the table small.
   */
  async revoke(jti: string, expiresAt: Date): Promise<void> {
    await this.prisma.revokedToken.upsert({
      where: { jti },
      create: { jti, expiresAt },
      update: {},
    });
    try {
      await this.prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    } catch (error) {
      // Pruning is housekeeping only; never fail a logout because of it.
      this.logger.warn(`Could not prune expired revoked tokens: ${(error as Error).message}`);
    }
  }
}
