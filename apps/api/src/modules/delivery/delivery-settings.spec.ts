import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createValidationPipe } from '../../common/pipes/validation.pipe.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { DeliveryController } from './delivery.controller.js';
import { DeliverySettingsService } from './delivery-settings.service.js';
import { UpdateDeliverySettingsDto } from './dto/delivery-settings.dto.js';

function setup(row: unknown = null) {
  const prisma = {
    deliverySettings: {
      findUnique: vi.fn().mockResolvedValue(row),
      upsert: vi.fn().mockImplementation(async ({ create }: { create: Record<string, unknown> }) => ({
        ...create,
        fixedFee: new Prisma.Decimal(String(create.fixedFee)),
        updatedAt: new Date('2026-12-02T10:00:00Z'),
      })),
    },
  };
  return { service: new DeliverySettingsService(prisma as unknown as PrismaService), prisma };
}

describe('DeliveryController', () => {
  const reflector = new Reflector();
  const handler = (name: 'get' | 'update') => DeliveryController.prototype[name];

  it('shows the settings publicly but lets only admins change them', () => {
    expect(reflector.get(IS_PUBLIC_KEY, handler('get'))).toBe(true);
    expect(reflector.get(ROLES_KEY, handler('update'))).toEqual([Role.ADMIN]);
    expect(reflector.get(IS_PUBLIC_KEY, handler('update'))).toBeUndefined();
  });
});

describe('DeliverySettingsService', () => {
  it('treats delivery as switched off until an admin saves settings', async () => {
    const { service } = setup(null);
    expect(await service.get()).toEqual({
      enabled: false,
      pricingMode: 'FIXED',
      fixedFee: '0.00',
      currency: 'EUR',
      updatedAt: null,
    });
    expect((await service.config()).enabled).toBe(false);
  });

  it('returns the saved configuration', async () => {
    const { service } = setup({
      id: 1,
      enabled: true,
      pricingMode: 'FIXED',
      fixedFee: new Prisma.Decimal('12.5'),
      currency: 'EUR',
      updatedAt: new Date('2026-12-01T00:00:00Z'),
    });
    expect(await service.get()).toMatchObject({ enabled: true, fixedFee: '12.50' });
    expect((await service.config()).fixedFee.toFixed(2)).toBe('12.50');
  });

  it('saves the single settings row with the fixed pricing mode', async () => {
    const { service, prisma } = setup();
    const saved = await service.update({ enabled: true, fixedFee: '15.00' });
    expect(prisma.deliverySettings.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, currency: 'EUR', enabled: true, pricingMode: 'FIXED', fixedFee: '15.00' },
      update: { enabled: true, pricingMode: 'FIXED', fixedFee: '15.00' },
    });
    expect(saved).toMatchObject({ enabled: true, fixedFee: '15.00' });
  });
});

describe('UpdateDeliverySettingsDto', () => {
  const pipe = createValidationPipe();
  const errorsFor = async (value: unknown) => {
    try {
      await pipe.transform(value, { type: 'body', metatype: UpdateDeliverySettingsDto });
      return undefined;
    } catch (error) {
      return (error as BadRequestException).getResponse() as { errors: Record<string, string[]> };
    }
  };

  it.each(['0', '15', '15.5', '9.99', 15])('accepts fee %s', async (fixedFee) => {
    expect(await errorsFor({ enabled: true, fixedFee })).toBeUndefined();
  });

  it.each(['-1', '1.999', 'abc', '10001', '1e3'])('rejects fee %s', async (fixedFee) => {
    expect((await errorsFor({ enabled: true, fixedFee }))?.errors).toHaveProperty('fixedFee');
  });

  it('requires an explicit enabled flag and rejects unknown settings', async () => {
    expect((await errorsFor({ fixedFee: '5' }))?.errors).toHaveProperty('enabled');
    expect((await errorsFor({ enabled: 'yes', fixedFee: '5' }))?.errors).toHaveProperty('enabled');
    expect((await errorsFor({ enabled: true, fixedFee: '5', pricingMode: 'DISTANCE' }))?.errors).toHaveProperty(
      'pricingMode',
    );
  });
});
