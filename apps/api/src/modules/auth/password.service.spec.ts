import { PasswordService } from './password.service.js';

describe('PasswordService (argon2id)', () => {
  const service = new PasswordService();

  it('hashes with argon2id and a random salt', async () => {
    const [a, b] = await Promise.all([
      service.hash('correct horse 1'),
      service.hash('correct horse 1'),
    ]);

    expect(a).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain('correct horse 1');
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await service.hash('correct horse 1');

    await expect(service.verify(hash, 'correct horse 1')).resolves.toBe(true);
    await expect(service.verify(hash, 'wrong horse 1')).resolves.toBe(false);
  });

  it('returns false for a malformed hash instead of throwing', async () => {
    await expect(service.verify('not-a-hash', 'x')).resolves.toBe(false);
  });

  it('always fails dummy verification', async () => {
    await expect(service.verifyDummy('anything')).resolves.toBe(false);
  });
});
