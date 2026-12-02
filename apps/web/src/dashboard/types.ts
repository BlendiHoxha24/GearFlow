import type { BookingPaymentStatus, BookingStatus } from '../bookings/types'
import type { PaginationMeta } from '../catalog/types'

export interface DashboardRange {
  from: string
  to: string
  timeZone: string
}

export interface DashboardSummary {
  range: DashboardRange
  currency: string
  revenue: { total: string; payments: number; averagePayment: string }
  /** Simulated test payments in the range; never part of revenue. */
  testPayments: { total: string; payments: number }
  bookings: { total: number; byStatus: Record<BookingStatus, number> }
  customers: { total: number; newInRange: number }
  products: { total: number; active: number }
}

export interface DashboardRevenue {
  range: DashboardRange
  currency: string
  total: string
  months: Array<{ month: string; revenue: string; payments: number }>
}

export interface RecentBooking {
  id: string
  reference: string
  status: BookingStatus
  paymentStatus: BookingPaymentStatus
  /** Paid with a simulated test payment: no real money. */
  paidWithTestPayment: boolean
  startDate: string
  endDate: string
  quantity: number
  totalAmount: string
  currency: string
  createdAt: string
  product: { id: string; name: string }
  customer: { id: string; firstName: string; lastName: string; email: string }
}

export interface DashboardBookings {
  range: DashboardRange
  total: number
  byStatus: Array<{ status: BookingStatus; count: number }>
  recent: { items: RecentBooking[]; meta: PaginationMeta }
}

export interface TopProduct {
  rank: number
  product: {
    id: string
    name: string
    brand: string | null
    model: string | null
    status: 'ACTIVE' | 'INACTIVE'
    category: string
    image: { url: string; altText: string | null } | null
  }
  bookings: number
  units: number
  bookedValue: string
}

export interface DashboardTopProducts {
  range: DashboardRange
  currency: string
  items: TopProduct[]
  meta: PaginationMeta
}
