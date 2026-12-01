import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service.js';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  const queryRaw = vi.fn();
  const prisma = { isConfigured: true, $queryRaw: queryRaw };
  let nodeEnv = 'development';
  let service: HealthService;

  beforeEach(async () => {
    queryRaw.mockReset();
    prisma.isConfigured = true;
    nodeEnv = 'development';
    await build();
  });

  async function build() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        { provide: ConfigService, useValue: { get: () => nodeEnv } },
      ],
    }).compile();

    service = moduleRef.get(HealthService);
  }

  it('reports ok when the database responds', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const report = await service.check();

    expect(report.status).toBe('ok');
    expect(report.service).toBe('gearflow-api');
    expect(report.checks.database.status).toBe('up');
    expect(report.checks.database.latencyMs).toBeTypeOf('number');
  });

  it('reports degraded with a readable reason when the database is unreachable', async () => {
    const prismaError = Object.assign(
      new Error('\nInvalid `prisma.$queryRaw()` invocation:\n\n\n'),
      { code: 'ECONNREFUSED' },
    );
    queryRaw.mockRejectedValue(prismaError);

    const report = await service.check();

    expect(report.status).toBe('degraded');
    expect(report.checks.database).toEqual({
      status: 'down',
      error: 'ECONNREFUSED: connection refused — is PostgreSQL running?',
    });
  });

  it('falls back to the error message when no code is present', async () => {
    queryRaw.mockRejectedValue(new Error('something broke\nstack details'));

    const report = await service.check();

    expect(report.checks.database.error).toBe('something broke');
  });

  it('reports the database as not configured without querying it', async () => {
    prisma.isConfigured = false;

    const report = await service.check();

    expect(report.status).toBe('degraded');
    expect(report.checks.database.status).toBe('down');
    expect(report.checks.database.error).toMatch(/not configured/);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('hides error details in production', async () => {
    nodeEnv = 'production';
    await build();
    vi.spyOn((service as unknown as { logger: { warn: () => void } }).logger, 'warn').mockImplementation(() => undefined);
    queryRaw.mockRejectedValue(Object.assign(new Error('x'), { code: 'ECONNREFUSED' }));

    const report = await service.check();

    expect(report.status).toBe('degraded');
    expect(report.checks.database).toEqual({ status: 'down' });
  });
});
