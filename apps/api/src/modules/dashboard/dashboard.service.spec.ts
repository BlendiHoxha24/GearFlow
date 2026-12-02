import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../../database/prisma.service.js';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

const NOW = new Date('2026-12-02T10:00:00Z');

function setup(timeZone = 'UTC') {
  const prisma = {
    product: { count: vi.fn(), findMany: vi.fn() },
    user: { count: vi.fn() },
    booking: { groupBy: vi.fn(), findMany: vi.fn() },
    payment: { aggregate: vi.fn() },
    $queryRaw: vi.fn(),
  };
  const service = new DashboardService(
    prisma as unknown as PrismaService,
    { get: () => timeZone } as unknown as ConfigService as never,
    () => NOW,
  );
  return { service, prisma };
}

describe('DashboardController', () => {
  it('is restricted to admins', () => {
    expect(new Reflector().get(ROLES_KEY, DashboardController)).toEqual([Role.ADMIN]);
  });
});

describe('DashboardService', () => {
  describe('summary', () => {
    function withData() {
      const ctx = setup();
      ctx.prisma.product.count.mockResolvedValueOnce(12).mockResolvedValueOnce(9);
      ctx.prisma.user.count.mockResolvedValueOnce(40).mockResolvedValueOnce(7);
      ctx.prisma.booking.groupBy.mockResolvedValue([
        { status: 'CONFIRMED', _count: { _all: 5 } },
        { status: 'PENDING', _count: { _all: 3 } },
        { status: 'CANCELLED', _count: { _all: 2 } },
      ]);
      ctx.prisma.payment.aggregate
        .mockResolvedValueOnce({ _sum: { amount: new Prisma.Decimal('1000.50') }, _count: { _all: 3 } })
        .mockResolvedValueOnce({ _sum: { amount: new Prisma.Decimal('80') }, _count: { _all: 2 } });
      return ctx;
    }

    it('aggregates real counts and revenue for the range', async () => {
      const { service } = withData();

      await expect(service.summary({ from: '2026-11-01', to: '2026-11-30' })).resolves.toEqual({
        range: { from: '2026-11-01', to: '2026-11-30', timeZone: 'UTC' },
        currency: 'EUR',
        revenue: { total: '1000.50', payments: 3, averagePayment: '333.50' },
        testPayments: { total: '80.00', payments: 2 },
        bookings: {
          total: 10,
          byStatus: { PENDING: 3, CONFIRMED: 5, ACTIVE: 0, COMPLETED: 0, CANCELLED: 2 },
        },
        customers: { total: 40, newInRange: 7 },
        products: { total: 12, active: 9 },
      });
    });

    it('counts revenue from real COMPLETED payments only, by payment date', async () => {
      const { service, prisma } = withData();
      await service.summary({ from: '2026-11-01', to: '2026-11-30' });

      const paidAt = { gte: new Date('2026-11-01T00:00:00Z'), lt: new Date('2026-12-01T00:00:00Z') };
      // Simulated test payments never count as revenue...
      expect(prisma.payment.aggregate.mock.calls[0][0].where).toEqual({
        status: 'COMPLETED',
        provider: { not: 'DEMO' },
        currency: 'EUR',
        paidAt,
      });
      // ...they are reported separately.
      expect(prisma.payment.aggregate.mock.calls[1][0].where).toEqual({
        status: 'COMPLETED',
        provider: 'DEMO',
        currency: 'EUR',
        paidAt,
      });
    });

    it('scopes bookings and new customers to the range; product totals are current', async () => {
      const { service, prisma } = withData();
      await service.summary({ from: '2026-11-01', to: '2026-11-30' });

      const createdAt = { gte: new Date('2026-11-01T00:00:00Z'), lt: new Date('2026-12-01T00:00:00Z') };
      expect(prisma.booking.groupBy.mock.calls[0][0].where).toEqual({ createdAt });
      expect(prisma.user.count.mock.calls[0][0]).toEqual({ where: { role: 'CUSTOMER' } });
      expect(prisma.user.count.mock.calls[1][0]).toEqual({ where: { role: 'CUSTOMER', createdAt } });
      expect(prisma.product.count.mock.calls[1][0]).toEqual({ where: { status: 'ACTIVE' } });
    });

    it('reports zero revenue without dividing by zero', async () => {
      const { service, prisma } = withData();
      prisma.payment.aggregate.mockReset().mockResolvedValue({ _sum: { amount: null }, _count: { _all: 0 } });
      const result = await service.summary({});
      expect(result.revenue).toEqual({ total: '0.00', payments: 0, averagePayment: '0.00' });
      expect(result.testPayments).toEqual({ total: '0.00', payments: 0 });
    });

    it('rejects an invalid range', async () => {
      const { service } = setup();
      await expect(service.summary({ from: '2026-12-01', to: '2026-11-01' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('revenue', () => {
    it('fills months without payments with zero and totals exactly', async () => {
      const { service, prisma } = setup();
      prisma.$queryRaw.mockResolvedValue([
        { month: '2026-09', revenue: '100.10', payments: 2 },
        { month: '2026-11', revenue: '200.20', payments: 1 },
      ]);

      const result = await service.revenue({ from: '2026-09-15', to: '2026-12-02' });

      expect(result.months).toEqual([
        { month: '2026-09', revenue: '100.10', payments: 2 },
        { month: '2026-10', revenue: '0.00', payments: 0 },
        { month: '2026-11', revenue: '200.20', payments: 1 },
        { month: '2026-12', revenue: '0.00', payments: 0 },
      ]);
      expect(result.total).toBe('300.30');
    });

    it('queries completed payments with index-friendly bounds in the business time zone', async () => {
      const { service, prisma } = setup('Europe/Berlin');
      prisma.$queryRaw.mockResolvedValue([]);

      await service.revenue({ from: '2026-07-01', to: '2026-07-31' });

      const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
      const sql = (strings as string[]).join('?');
      expect(sql).toContain("p.status = 'COMPLETED'");
      expect(sql).toContain("p.provider <> 'DEMO'");
      expect(sql).toContain('p.paid_at >= ?');
      expect(sql).toContain('p.paid_at < ?');
      expect(sql).toContain('AT TIME ZONE ?');
      expect(values).toEqual([
        'Europe/Berlin',
        'EUR',
        new Date('2026-06-30T22:00:00.000Z'),
        new Date('2026-07-31T22:00:00.000Z'),
      ]);
    });
  });

  describe('bookings', () => {
    it('returns every status in lifecycle order and paginates recent bookings', async () => {
      const { service, prisma } = setup();
      prisma.booking.groupBy.mockResolvedValue([
        { status: 'COMPLETED', _count: { _all: 4 } },
        { status: 'PENDING', _count: { _all: 21 } },
      ]);
      prisma.booking.findMany.mockResolvedValue([
        {
          id: '0193f6a0-0000-7000-8000-00000000b001',
          status: 'PENDING',
          startDate: new Date('2026-12-10T00:00:00Z'),
          endDate: new Date('2026-12-12T00:00:00Z'),
          quantity: 2,
          totalAmount: new Prisma.Decimal('153'),
          currency: 'EUR',
          createdAt: new Date('2026-12-01T09:00:00Z'),
          product: { id: 'prod-1', name: 'Drill' },
          user: { id: 'u1', firstName: 'Ada', lastName: 'L', email: 'ada@example.com' },
          payments: [{ status: 'COMPLETED', provider: 'PAYPAL' }],
        },
        {
          id: '0193f6a0-0000-7000-8000-00000000b002',
          status: 'CONFIRMED',
          startDate: new Date('2026-12-10T00:00:00Z'),
          endDate: new Date('2026-12-12T00:00:00Z'),
          quantity: 1,
          totalAmount: new Prisma.Decimal('50'),
          currency: 'EUR',
          createdAt: new Date('2026-12-01T08:00:00Z'),
          product: { id: 'prod-1', name: 'Drill' },
          user: { id: 'u1', firstName: 'Ada', lastName: 'L', email: 'ada@example.com' },
          payments: [{ status: 'CANCELLED', provider: 'PAYPAL' }, { status: 'COMPLETED', provider: 'DEMO' }],
        },
      ]);

      const result = await service.bookings({ page: 2, pageSize: 10 });

      expect(result.byStatus).toEqual([
        { status: 'PENDING', count: 21 },
        { status: 'CONFIRMED', count: 0 },
        { status: 'ACTIVE', count: 0 },
        { status: 'COMPLETED', count: 4 },
        { status: 'CANCELLED', count: 0 },
      ]);
      expect(result.total).toBe(25);
      expect(prisma.booking.findMany.mock.calls[0][0]).toMatchObject({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 10,
        take: 10,
      });
      expect(result.recent.meta).toEqual({ page: 2, pageSize: 10, total: 25, totalPages: 3 });
      expect(result.recent.items[0]).toMatchObject({
        reference: 'GF-0000B001',
        paymentStatus: 'PAID',
        paidWithTestPayment: false,
        startDate: '2026-12-10',
        totalAmount: '153.00',
      });
      // A booking paid with a simulated test payment is flagged, so it can be labelled.
      expect(result.recent.items[1]).toMatchObject({ paymentStatus: 'PAID', paidWithTestPayment: true });
    });
  });

  describe('topProducts', () => {
    it('ranks products by bookings (excluding cancelled) with one product query per page', async () => {
      const { service, prisma } = setup();
      prisma.booking.groupBy.mockResolvedValue([
        { productId: 'p2', _count: { productId: 9 }, _sum: { quantity: 14, totalAmount: new Prisma.Decimal('900') } },
        { productId: 'p1', _count: { productId: 4 }, _sum: { quantity: 4, totalAmount: new Prisma.Decimal('120.5') } },
      ]);
      prisma.$queryRaw.mockResolvedValue([{ count: 7 }]);
      prisma.product.findMany.mockResolvedValue([
        { id: 'p1', name: 'Saw', brand: null, model: null, status: 'ACTIVE', category: { name: 'Tools' }, images: [] },
        {
          id: 'p2',
          name: 'Camera',
          brand: 'Canon',
          model: 'R5',
          status: 'INACTIVE',
          category: { name: 'Cameras' },
          images: [{ id: 'i1', url: '/uploads/products/a.jpg', altText: 'Camera', sortOrder: 0 }],
        },
      ]);

      const result = await service.topProducts({ page: 2, pageSize: 2 });

      const groupArgs = prisma.booking.groupBy.mock.calls[0][0];
      expect(groupArgs.where.status).toEqual({ not: 'CANCELLED' });
      expect(groupArgs.orderBy[0]).toEqual({ _count: { productId: 'desc' } });
      expect(groupArgs).toMatchObject({ skip: 2, take: 2 });
      expect(prisma.product.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({ id: { in: ['p2', 'p1'] } });

      expect(result.items.map((i) => [i.rank, i.product.name, i.bookings, i.units, i.bookedValue])).toEqual([
        [3, 'Camera', 9, 14, '900.00'],
        [4, 'Saw', 4, 4, '120.50'],
      ]);
      expect(result.items[0].product.image).toEqual({ url: '/uploads/products/a.jpg', altText: 'Camera' });
      expect(result.meta).toEqual({ page: 2, pageSize: 2, total: 7, totalPages: 4 });
    });

    it('returns an empty page without querying products', async () => {
      const { service, prisma } = setup();
      prisma.booking.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([{ count: 0 }]);

      const result = await service.topProducts({});

      expect(result.items).toEqual([]);
      expect(result.meta.total).toBe(0);
      expect(prisma.product.findMany).not.toHaveBeenCalled();
    });
  });
});
