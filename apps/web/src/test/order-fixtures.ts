import { addDays, localToday } from '../bookings/estimate'
import type { Order, OrderQuote } from '../orders/types'

export const CAMERA_ID = '0193f6a0-0000-7000-8000-00000000000a'
export const DRONE_ID = '0193f6a0-0000-7000-8000-00000000000b'

/** A rental period in the future, relative to the real date the tests run on. */
export const period = () => ({ startDate: addDays(localToday(), 10), endDate: addDays(localToday(), 12) })

export function quoteFixture(overrides: Partial<OrderQuote> = {}): OrderQuote {
  const { startDate, endDate } = period()
  return {
    startDate,
    endDate,
    days: 3,
    currency: 'EUR',
    items: [
      {
        productId: CAMERA_ID,
        name: 'Canon EOS R5',
        slug: 'canon-eos-r5',
        image: null,
        quantity: 2,
        stock: 3,
        available: 3,
        dailyRate: '89.00',
        lineTotal: '534.00',
        depositAmount: '3000.00',
        problem: null,
        message: null,
      },
    ],
    subtotal: '534.00',
    deliveryFee: '15.00',
    total: '549.00',
    depositTotal: '3000.00',
    delivery: { enabled: true, pricingMode: 'FIXED' },
    canOrder: true,
    ...overrides,
  }
}

export function orderFixture(overrides: Partial<Order> = {}): Order {
  return {
    id: '0193f6a0-0000-7000-8000-0000000000aa',
    reference: 'ORD-7K3M9QX2',
    status: 'PENDING',
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    days: 3,
    subtotal: '534.00',
    deliveryFee: '15.00',
    total: '549.00',
    depositTotal: '3000.00',
    currency: 'EUR',
    deliveryPricingMode: 'FIXED',
    confirmedAt: null,
    preparingAt: null,
    shippedAt: null,
    deliveredAt: null,
    cancelledAt: null,
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    customer: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
    delivery: {
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '+49 30 1234567',
      city: 'Berlin',
      street: 'Unter den Linden',
      houseNumber: '12a',
      apartment: '4B',
      instructions: 'Ring twice',
      latitude: 52.517037,
      longitude: 13.388861,
    },
    items: [
      {
        id: 'item-1',
        productId: CAMERA_ID,
        productName: 'Canon EOS R5',
        productSku: 'GF-DEMO-CAM-001',
        dailyRate: '89.00',
        quantity: 2,
        days: 3,
        lineTotal: '534.00',
        depositAmount: '3000.00',
        currency: 'EUR',
        product: { id: CAMERA_ID, slug: 'canon-eos-r5', images: [] },
        booking: { id: '0193f6a0-0000-7000-8000-0000000000b1', reference: 'GF-000000B1', status: 'PENDING' },
      },
    ],
    allowedTransitions: [],
    ...overrides,
  }
}
