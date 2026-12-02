import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_PAGE_SIZE, paginationMeta, type PaginationMeta } from '../../common/dto/pagination.js';
import { fieldValidationError } from '../../common/http-errors.js';
import { formatMoney } from '../../common/validation/money.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  ProductStatus,
  Role,
} from '../../generated/prisma/client.js';
import { fromDbDate, todayIn } from '../bookings/booking-dates.js';
import {
  bookingReference,
  paidWithTestPayment,
  paymentStatusOf,
  type BookingPaymentStatus,
} from '../bookings/booking.types.js';
import { BOOKING_CLOCK, type Clock } from '../bookings/bookings.service.js';
import { imageOrder, imageSelect } from '../products/product.types.js';
import { monthsInRange, resolveRange, type DateRange } from './dashboard-range.js';

/** All prices and payments in GearFlow are in EUR. */
export const DASHBOARD_CURRENCY = 'EUR';

/** Booking statuses in lifecycle order (used for stable chart ordering). */
export const STATUS_ORDER: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.ACTIVE,
  BookingStatus.COMPLETED,
  BookingStatus.CANCELLED,
];

export interface RangeResponse {
  from: string;
  to: string;
  timeZone: string;
}

export interface SummaryResponse {
  range: RangeResponse;
  currency: string;
  revenue: { total: string; payments: number; averagePayment: string };
  /** Simulated development payments in the range. Never included in revenue. */
  testPayments: { total: string; payments: number };
  bookings: { total: number; byStatus: Record<BookingStatus, number> };
  customers: { total: number; newInRange: number };
  products: { total: number; active: number };
}

export interface RevenueResponse {
  range: RangeResponse;
  currency: string;
  total: string;
  months: Array<{ month: string; revenue: string; payments: number }>;
}

export interface RecentBooking {
  id: string;
  reference: string;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  /** Paid with a simulated test payment: no real money. */
  paidWithTestPayment: boolean;
  startDate: string;
  endDate: string;
  quantity: number;
  totalAmount: string;
  currency: string;
  createdAt: Date;
  product: { id: string; name: string };
  customer: { id: string; firstName: string; lastName: string; email: string };
}

export interface BookingsResponse {
  range: RangeResponse;
  total: number;
  byStatus: Array<{ status: BookingStatus; count: number }>;
  recent: { items: RecentBooking[]; meta: PaginationMeta };
}

export interface TopProduct {
  rank: number;
  product: {
    id: string;
    name: string;
    brand: string | null;
    model: string | null;
    status: ProductStatus;
    category: string;
    image: { url: string; altText: string | null } | null;
  };
  /** Bookings for this product in the range (cancelled excluded). */
  bookings: number;
  /** Units booked across those bookings. */
  units: number;
  /** Sum of those bookings' totals (booked value, not necessarily paid). */
  bookedValue: string;
}

export interface TopProductsResponse {
  range: RangeResponse;
  currency: string;
  items: TopProduct[];
  meta: PaginationMeta;
}

/**
 * Admin analytics computed from live PostgreSQL data. Every widget is scoped to
 * the same date range, interpreted in the business time zone (APP_TIMEZONE):
 * bookings by creation date, revenue by payment date.
 */
@Injectable()
export class DashboardService {
  private readonly timeZone: string;
  private readonly clock: Clock;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<EnvironmentVariables, true>,
    @Optional() @Inject(BOOKING_CLOCK) clock?: Clock,
  ) {
    this.timeZone = config.get('APP_TIMEZONE', { infer: true });
    this.clock = clock ?? (() => new Date());
  }

  range(input: { from?: string; to?: string }): DateRange {
    const result = resolveRange(input, todayIn(this.timeZone, this.clock()), this.timeZone);
    if ('field' in result) throw fieldValidationError(result.field, result.message);
    return result;
  }

  async summary(input: { from?: string; to?: string }): Promise<SummaryResponse> {
    const range = this.range(input);
    const createdInRange = { gte: range.start, lt: range.end };

    // Independent aggregate queries run in parallel; each is a single indexed COUNT/SUM.
    const [productsTotal, productsActive, customersTotal, customersNew, statusGroups, revenue, testPayments] =
      await Promise.all([
        this.prisma.product.count(),
        this.prisma.product.count({ where: { status: ProductStatus.ACTIVE } }),
        this.prisma.user.count({ where: { role: Role.CUSTOMER } }),
        this.prisma.user.count({ where: { role: Role.CUSTOMER, createdAt: createdInRange } }),
        this.prisma.booking.groupBy({
          by: ['status'],
          where: { createdAt: createdInRange },
          _count: { _all: true },
        }),
        this.prisma.payment.aggregate({
          where: this.completedPaymentsWhere(range),
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.payment.aggregate({
          where: { ...this.completedPaymentsWhere(range), provider: PaymentProvider.DEMO },
          _sum: { amount: true },
          _count: { _all: true },
        }),
      ]);

    const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<BookingStatus, number>;
    for (const group of statusGroups) byStatus[group.status] = group._count._all;
    const revenueTotal = revenue._sum.amount ?? new Prisma.Decimal(0);
    const payments = revenue._count._all;

    return {
      range: this.rangeResponse(range),
      currency: DASHBOARD_CURRENCY,
      revenue: {
        total: formatMoney(revenueTotal),
        payments,
        averagePayment: formatMoney(payments > 0 ? revenueTotal.div(payments) : new Prisma.Decimal(0)),
      },
      testPayments: {
        total: formatMoney(testPayments._sum.amount ?? new Prisma.Decimal(0)),
        payments: testPayments._count._all,
      },
      bookings: {
        total: statusGroups.reduce((sum, g) => sum + g._count._all, 0),
        byStatus,
      },
      customers: { total: customersTotal, newInRange: customersNew },
      products: { total: productsTotal, active: productsActive },
    };
  }

  /** Revenue from COMPLETED payments only (test payments excluded), grouped by calendar month (business time zone). */
  async revenue(input: { from?: string; to?: string }): Promise<RevenueResponse> {
    const range = this.range(input);

    // The WHERE clause uses plain timestamp bounds so the (status, paid_at) index applies;
    // only the grouping key converts to the business time zone.
    const rows = await this.prisma.$queryRaw<Array<{ month: string; revenue: string; payments: number }>>`
      SELECT to_char(date_trunc('month', p.paid_at AT TIME ZONE ${this.timeZone}), 'YYYY-MM') AS month,
             SUM(p.amount)::text AS revenue,
             COUNT(*)::int AS payments
      FROM payments p
      WHERE p.status = 'COMPLETED'
        AND p.provider <> 'DEMO'
        AND p.currency = ${DASHBOARD_CURRENCY}
        AND p.paid_at >= ${range.start}
        AND p.paid_at < ${range.end}
      GROUP BY 1
      ORDER BY 1`;

    const byMonth = new Map(rows.map((r) => [r.month, r]));
    let total = new Prisma.Decimal(0);
    const months = monthsInRange(range.from, range.to).map((month) => {
      const row = byMonth.get(month);
      const revenue = new Prisma.Decimal(row?.revenue ?? 0);
      total = total.add(revenue);
      return { month, revenue: formatMoney(revenue), payments: Number(row?.payments ?? 0) };
    });

    return { range: this.rangeResponse(range), currency: DASHBOARD_CURRENCY, total: formatMoney(total), months };
  }

  /** Bookings by status plus a paginated list of the most recent bookings in the range. */
  async bookings(input: { from?: string; to?: string; page?: number; pageSize?: number }): Promise<BookingsResponse> {
    const range = this.range(input);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.BookingWhereInput = { createdAt: { gte: range.start, lt: range.end } };

    const [statusGroups, recent] = await Promise.all([
      this.prisma.booking.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.booking.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          status: true,
          startDate: true,
          endDate: true,
          quantity: true,
          totalAmount: true,
          currency: true,
          createdAt: true,
          product: { select: { id: true, name: true } },
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
          payments: { select: { status: true, provider: true } },
        },
      }),
    ]);

    const counts = new Map(statusGroups.map((g) => [g.status, g._count._all]));
    const total = statusGroups.reduce((sum, g) => sum + g._count._all, 0);

    return {
      range: this.rangeResponse(range),
      total,
      byStatus: STATUS_ORDER.map((status) => ({ status, count: counts.get(status) ?? 0 })),
      recent: {
        items: recent.map((b) => ({
          id: b.id,
          reference: bookingReference(b.id),
          status: b.status,
          paymentStatus: paymentStatusOf(b.payments),
          paidWithTestPayment: paidWithTestPayment(b.payments),
          startDate: fromDbDate(b.startDate),
          endDate: fromDbDate(b.endDate),
          quantity: b.quantity,
          totalAmount: formatMoney(b.totalAmount),
          currency: b.currency,
          createdAt: b.createdAt,
          product: b.product,
          customer: b.user,
        })),
        meta: paginationMeta(page, pageSize, total),
      },
    };
  }

  /** Most rented products in the range: ranked by bookings, then units (cancelled bookings excluded). */
  async topProducts(input: { from?: string; to?: string; page?: number; pageSize?: number }): Promise<TopProductsResponse> {
    const range = this.range(input);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.BookingWhereInput = {
      createdAt: { gte: range.start, lt: range.end },
      status: { not: BookingStatus.CANCELLED },
    };

    const [groups, distinct] = await Promise.all([
      this.prisma.booking.groupBy({
        by: ['productId'],
        where,
        _count: { productId: true },
        _sum: { quantity: true, totalAmount: true },
        orderBy: [{ _count: { productId: 'desc' } }, { _sum: { quantity: 'desc' } }, { productId: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(DISTINCT b.product_id)::int AS count
        FROM bookings b
        WHERE b.created_at >= ${range.start}
          AND b.created_at < ${range.end}
          AND b.status <> 'CANCELLED'`,
    ]);

    // One query for the details of the products on this page.
    const products = groups.length
      ? await this.prisma.product.findMany({
          where: { id: { in: groups.map((g) => g.productId) } },
          select: {
            id: true,
            name: true,
            brand: true,
            model: true,
            status: true,
            category: { select: { name: true } },
            images: { select: imageSelect, orderBy: [...imageOrder], take: 1 },
          },
        })
      : [];
    const byId = new Map(products.map((p) => [p.id, p]));

    const items: TopProduct[] = groups.flatMap((group, index) => {
      const product = byId.get(group.productId);
      if (!product) return [];
      const image = product.images[0];
      return [
        {
          rank: (page - 1) * pageSize + index + 1,
          product: {
            id: product.id,
            name: product.name,
            brand: product.brand,
            model: product.model,
            status: product.status,
            category: product.category.name,
            image: image ? { url: image.url, altText: image.altText } : null,
          },
          bookings: group._count.productId,
          units: group._sum.quantity ?? 0,
          bookedValue: formatMoney(group._sum.totalAmount ?? new Prisma.Decimal(0)),
        },
      ];
    });

    return {
      range: this.rangeResponse(range),
      currency: DASHBOARD_CURRENCY,
      items,
      meta: paginationMeta(page, pageSize, Number(distinct[0]?.count ?? 0)),
    };
  }

  /** Real revenue: completed payments, excluding simulated test payments. */
  private completedPaymentsWhere(range: DateRange): Prisma.PaymentWhereInput {
    return {
      status: PaymentStatus.COMPLETED,
      provider: { not: PaymentProvider.DEMO },
      currency: DASHBOARD_CURRENCY,
      paidAt: { gte: range.start, lt: range.end },
    };
  }

  private rangeResponse(range: DateRange): RangeResponse {
    return { from: range.from, to: range.to, timeZone: this.timeZone };
  }
}
