import type { ProductImage } from '../catalog/types'
import type { PaymentStatus } from '../payments/types'

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'

export interface Booking {
  id: string
  reference: string
  status: BookingStatus
  /** YYYY-MM-DD, inclusive */
  startDate: string
  /** YYYY-MM-DD, inclusive */
  endDate: string
  days: number
  quantity: number
  /** Daily rate per unit when the booking was made (decimal string). */
  dailyRate: string
  totalAmount: string
  depositAmount: string
  currency: string
  notes: string | null
  confirmedAt: string | null
  cancelledAt: string | null
  createdAt: string
  updatedAt: string
  product: {
    id: string
    name: string
    slug: string
    brand: string | null
    model: string | null
    status: 'ACTIVE' | 'INACTIVE'
    images: ProductImage[]
  }
  customer: { id: string; email: string; firstName: string; lastName: string }
  paymentStatus: BookingPaymentStatus
  /** Paid with a simulated test payment (development only): no real money. */
  paidWithTestPayment: boolean
  /** The home delivery order this booking belongs to; such bookings are managed through the order. */
  order: { id: string; reference: string } | null
  /** Payment attempts, newest first. */
  payments: BookingPayment[]
  /** Actions the current viewer may take (decided by the server). */
  permissions: {
    cancel: boolean
    edit: boolean
    pay: boolean
    transitions: BookingStatus[]
  }
}

export type BookingPaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED'

export interface BookingPayment {
  id: string
  status: PaymentStatus
  amount: string
  currency: string
  provider: 'PAYPAL' | 'DEMO'
  providerOrderId: string | null
  providerCaptureId: string | null
  failureReason: string | null
  paidAt: string | null
  refundedAt: string | null
  createdAt: string
}

export interface Availability {
  productId: string
  startDate: string
  endDate: string
  days: number
  stock: number
  available: number
}

export interface BookingQuery {
  status?: BookingStatus
  q?: string
  sort?: 'newest' | 'oldest' | 'start_asc' | 'start_desc'
  page?: number
  pageSize?: number
}

export interface CreateBookingInput {
  productId: string
  startDate: string
  endDate: string
  quantity: number
  notes?: string
}
