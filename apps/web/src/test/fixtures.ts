import type { Booking } from '../bookings/types'
import type { Product } from '../catalog/types'

export const productFixture: Product = {
  id: '0193f6a0-0000-7000-8000-000000000001',
  name: 'Canon EOS R5',
  slug: 'canon-eos-r5',
  sku: null,
  brand: 'Canon',
  model: 'EOS R5',
  description: null,
  dailyRate: '25.50',
  depositAmount: '100.00',
  currency: 'EUR',
  quantity: 3,
  status: 'ACTIVE',
  category: { id: '0193f6a0-1234-7abc-8def-0123456789ab', name: 'Cameras', slug: 'cameras' },
  images: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

export function bookingFixture(overrides: Partial<Booking> = {}): Booking {
  return {
    id: '0193f6a0-0000-7000-8000-00000000b001',
    reference: 'GF-0000B001',
    status: 'PENDING',
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    days: 3,
    quantity: 2,
    dailyRate: '25.50',
    totalAmount: '153.00',
    depositAmount: '200.00',
    currency: 'EUR',
    notes: null,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    product: {
      id: productFixture.id,
      name: productFixture.name,
      slug: productFixture.slug,
      brand: 'Canon',
      model: 'EOS R5',
      status: 'ACTIVE',
      images: [],
    },
    customer: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
    paymentStatus: 'UNPAID',
    paidWithTestPayment: false,
    order: null,
    payments: [],
    permissions: { cancel: true, edit: true, pay: false, transitions: [] },
    ...overrides,
  }
}
