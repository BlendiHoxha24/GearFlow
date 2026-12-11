import type { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { availableUnits } from './booking-calculations.js';
import { fromDbDate, toDbDate } from './booking-dates.js';
import { RESERVING_STATUSES } from './booking-rules.js';

type Db = Prisma.TransactionClient | PrismaService;

/**
 * Locks product rows for the rest of the transaction, so concurrent requests
 * reserving the same products wait for each other and can never both take the
 * last unit. Rows are locked in a fixed (sorted) order to avoid deadlocks when
 * one request reserves several products.
 */
export async function lockProducts(tx: Prisma.TransactionClient, productIds: string[]): Promise<void> {
  for (const id of [...new Set(productIds)].sort()) {
    await tx.$queryRaw`SELECT id FROM products WHERE id = ${id}::uuid FOR UPDATE`;
  }
}

/**
 * Units free for the whole period for several products, with one query for all of
 * them (instead of one per product). Returns a map of product ID → free units.
 */
export async function freeUnitsForProducts(
  db: Db,
  products: Array<{ id: string; quantity: number }>,
  startDate: string,
  endDate: string,
): Promise<Map<string, number>> {
  const free = new Map<string, number>();
  if (products.length === 0) return free;
  const overlapping = await db.booking.findMany({
    where: {
      productId: { in: products.map((p) => p.id) },
      status: { in: RESERVING_STATUSES },
      startDate: { lte: toDbDate(endDate) },
      endDate: { gte: toDbDate(startDate) },
    },
    select: { productId: true, startDate: true, endDate: true, quantity: true },
  });
  for (const product of products) {
    const reservations = overlapping
      .filter((b) => b.productId === product.id)
      .map((b) => ({ startDate: fromDbDate(b.startDate), endDate: fromDbDate(b.endDate), quantity: b.quantity }));
    free.set(product.id, availableUnits(product.quantity, reservations, startDate, endDate));
  }
  return free;
}

/** Units free for the whole period, ignoring `excludeBookingId` (when rescheduling). */
export async function freeUnits(
  db: Db,
  product: { id: string; quantity: number },
  startDate: string,
  endDate: string,
  excludeBookingId?: string,
): Promise<number> {
  const overlapping = await db.booking.findMany({
    where: {
      productId: product.id,
      status: { in: RESERVING_STATUSES },
      startDate: { lte: toDbDate(endDate) },
      endDate: { gte: toDbDate(startDate) },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    },
    select: { startDate: true, endDate: true, quantity: true },
  });
  return availableUnits(
    product.quantity,
    overlapping.map((b) => ({
      startDate: fromDbDate(b.startDate),
      endDate: fromDbDate(b.endDate),
      quantity: b.quantity,
    })),
    startDate,
    endDate,
  );
}
