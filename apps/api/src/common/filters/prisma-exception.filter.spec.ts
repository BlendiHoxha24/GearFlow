import type { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaExceptionFilter } from './prisma-exception.filter.js';

function hostWithResponse() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

const known = (code: string, message = 'secret SQL details') =>
  new Prisma.PrismaClientKnownRequestError(message, {
    code,
    clientVersion: 'test',
  });

describe('PrismaExceptionFilter', () => {
  const filter = new PrismaExceptionFilter();

  beforeAll(() => {
    // Keep test output clean; the filter logs every database error.
    vi.spyOn(
      (filter as unknown as { logger: { error: () => void } }).logger,
      'error',
    ).mockImplementation(() => undefined);
  });

  it.each([
    ['ECONNREFUSED', 503],
    ['P1001', 503],
    ['P2028', 503],
    ['P2034', 503],
    ['P2002', 409],
    ['P2025', 404],
    ['P2003', 500],
  ])('maps %s to HTTP %i', (code, expected) => {
    const { host, status } = hostWithResponse();
    filter.catch(known(code), host);
    expect(status).toHaveBeenCalledWith(expected);
  });

  it('never exposes internal error details', () => {
    const { host, json } = hostWithResponse();
    filter.catch(known('P2003', 'relation "users" password_hash leaked'), host);

    const body = JSON.stringify(json.mock.calls[0]);
    expect(body).not.toContain('password_hash');
    expect(body).toContain('An unexpected error occurred');
  });
});
