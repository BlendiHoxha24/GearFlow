import { randomBytes } from 'node:crypto';
import { formatMoney } from '../../common/validation/money.js';
import type {
  BookingStatus,
  DeliveryPricingMode,
  OrderStatus,
  Prisma,
} from '../../generated/prisma/client.js';
import { fromDbDate, rentalDays } from '../bookings/booking-dates.js';
import { bookingReference } from '../bookings/booking.types.js';
import { imageOrder, imageSelect } from '../products/product.types.js';

export const orderInclude = {
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
  deliveryAddress: true,
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      booking: { select: { id: true, status: true } },
      product: {
        select: {
          id: true,
          slug: true,
          images: { select: imageSelect, orderBy: [...imageOrder], take: 1 },
        },
      },
    },
  },
} as const satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface DeliveryAddressResponse {
  firstName: string;
  lastName: string;
  phone: string;
  city: string;
  street: string;
  houseNumber: string;
  apartment: string | null;
  instructions: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface OrderItemResponse {
  id: string;
  productId: string;
  /** Snapshot taken when the order was placed. */
  productName: string;
  productSku: string | null;
  dailyRate: string;
  quantity: number;
  days: number;
  lineTotal: string;
  depositAmount: string;
  currency: string;
  /** Current product details for links and pictures (the price above is what was ordered). */
  product: OrderWithRelations['items'][number]['product'];
  /** The booking that reserves the units. */
  booking: { id: string; reference: string; status: BookingStatus };
}

export interface OrderResponse {
  id: string;
  reference: string;
  status: OrderStatus;
  startDate: string;
  endDate: string;
  days: number;
  subtotal: string;
  deliveryFee: string;
  total: string;
  depositTotal: string;
  currency: string;
  deliveryPricingMode: DeliveryPricingMode;
  confirmedAt: Date | null;
  preparingAt: Date | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  customer: OrderWithRelations['user'];
  delivery: DeliveryAddressResponse | null;
  items: OrderItemResponse[];
  /** Status changes the current viewer may make (empty for customers). */
  allowedTransitions: OrderStatus[];
}

export function toOrderResponse(order: OrderWithRelations, allowedTransitions: OrderStatus[]): OrderResponse {
  const startDate = fromDbDate(order.startDate);
  const endDate = fromDbDate(order.endDate);
  const address = order.deliveryAddress;
  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    startDate,
    endDate,
    days: rentalDays(startDate, endDate),
    subtotal: formatMoney(order.subtotal),
    deliveryFee: formatMoney(order.deliveryFee),
    total: formatMoney(order.total),
    depositTotal: formatMoney(order.depositTotal),
    currency: order.currency,
    deliveryPricingMode: order.deliveryPricingMode,
    confirmedAt: order.confirmedAt,
    preparingAt: order.preparingAt,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    customer: order.user,
    delivery: address
      ? {
          firstName: address.firstName,
          lastName: address.lastName,
          phone: address.phone,
          city: address.city,
          street: address.street,
          houseNumber: address.houseNumber,
          apartment: address.apartment,
          instructions: address.instructions,
          latitude: address.latitude === null ? null : address.latitude.toNumber(),
          longitude: address.longitude === null ? null : address.longitude.toNumber(),
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productSku: item.productSku,
      dailyRate: formatMoney(item.dailyRate),
      quantity: item.quantity,
      days: item.days,
      lineTotal: formatMoney(item.lineTotal),
      depositAmount: formatMoney(item.depositAmount),
      currency: item.currency,
      product: item.product,
      booking: { id: item.booking.id, reference: bookingReference(item.booking.id), status: item.booking.status },
    })),
    allowedTransitions,
  };
}

/** Crockford base32 without ambiguous characters (no I, L, O, U). */
const REFERENCE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Random order reference such as ORD-7K3M9QX2 (32^8 ≈ 10^12 combinations). */
export function generateOrderReference(): string {
  const bytes = randomBytes(8);
  let code = '';
  for (const byte of bytes) code += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  return `ORD-${code}`;
}
