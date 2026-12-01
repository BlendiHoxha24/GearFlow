import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

/**
 * Argon2id parameters following the OWASP Password Storage Cheat Sheet
 * (m = 19 MiB, t = 2, p = 1).
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      // Malformed hash: treat as a failed verification instead of a server error.
      return false;
    }
  }

  /**
   * Runs a verification against a throwaway hash so that logins for unknown
   * emails take about as long as logins with a wrong password. This stops
   * attackers from finding out which emails are registered by timing responses.
   */
  async verifyDummy(password: string): Promise<false> {
    this.dummyHash ??= this.hash(randomBytes(32).toString('hex'));
    await this.verify(await this.dummyHash, password);
    return false;
  }
}
