import type { PrismaService } from '../../database/prisma.service.js';
import { SessionRevocationService } from './session-revocation.service.js';

function setup() {
  const revokedToken = { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() };
  const service = new SessionRevocationService({ revokedToken } as unknown as PrismaService);
  return { service, revokedToken };
}

describe('SessionRevocationService', () => {
  it('reports whether a token ID was revoked', async () => {
    const { service, revokedToken } = setup();
    revokedToken.findUnique.mockResolvedValueOnce({ jti: 'a' }).mockResolvedValueOnce(null);

    await expect(service.isRevoked('a')).resolves.toBe(true);
    await expect(service.isRevoked('b')).resolves.toBe(false);
    expect(revokedToken.findUnique).toHaveBeenCalledWith({ where: { jti: 'a' }, select: { jti: true } });
  });

  it('records a revocation idempotently and prunes expired entries', async () => {
    const { service, revokedToken } = setup();
    const expiresAt = new Date('2026-12-03T10:00:00Z');

    await service.revoke('token-1', expiresAt);

    expect(revokedToken.upsert).toHaveBeenCalledWith({
      where: { jti: 'token-1' },
      create: { jti: 'token-1', expiresAt },
      update: {},
    });
    expect(revokedToken.deleteMany).toHaveBeenCalledWith({ where: { expiresAt: { lt: expect.any(Date) } } });
  });

  it('still succeeds when pruning fails', async () => {
    const { service, revokedToken } = setup();
    revokedToken.deleteMany.mockRejectedValue(new Error('timeout'));
    vi.spyOn((service as unknown as { logger: { warn: () => void } }).logger, 'warn').mockImplementation(
      () => undefined,
    );

    await expect(service.revoke('token-1', new Date())).resolves.toBeUndefined();
  });
});
