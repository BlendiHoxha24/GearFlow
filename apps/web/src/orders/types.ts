import type { BookingStatus } from '../bookings/types'
import type { ProductImage } from '../catalog/types'

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'

export type DeliveryPricingMode = 'FIXED'

/** Delivery contact and address as entered at checkout. */
export interface DeliveryDetails {
  firstName: string
  lastName: string
  phone: string
  city: string
  street: string
  houseNumber: string
  apartment: string | null
  instructions: string | null
  /** Optional map pin (WGS 84). Both set or both null. */
  latitude: number | null
  longitude: number | null
}

export interface OrderItem {
  id: string
  productId: string
  /** Name and price when the order was placed. */
  productName: string
  productSku: string | null
  dailyRate: string
  quantity: number
  days: number
  lineTotal: string
  depositAmount: string
  currency: string
  product: { id: string; slug: string; images: ProductImage[] }
  booking: { id: string; reference: string; status: BookingStatus }
}

export interface Order {
  id: string
  reference: string
  status: OrderStatus
  /** Delivery day and first rental day (YYYY-MM-DD). */
  startDate: string
  /** Last rental day (inclusive). */
  endDate: string
  days: number
  subtotal: string
  deliveryFee: string
  total: string
  depositTotal: string
  currency: string
  deliveryPricingMode: DeliveryPricingMode
  confirmedAt: string | null
  preparingAt: string | null
  shippedAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  createdAt: string
  updatedAt: string
  customer: { id: string; email: string; firstName: string; lastName: string }
  delivery: DeliveryDetails | null
  items: OrderItem[]
  /** Status changes the viewer may make (admins only; empty for customers). */
  allowedTransitions: OrderStatus[]
}

export type QuoteProblem = 'UNAVAILABLE' | 'NOT_ENOUGH_STOCK' | 'FULLY_BOOKED'

export interface QuoteItem {
  productId: string
  name: string | null
  slug: string | null
  image: ProductImage | null
  quantity: number
  stock: number | null
  available: number | null
  dailyRate: string | null
  lineTotal: string | null
  depositAmount: string | null
  problem: QuoteProblem | null
  message: string | null
}

/** Prices calculated by the server from current database prices. */
export interface OrderQuote {
  startDate: string
  endDate: string
  days: number
  currency: string
  items: QuoteItem[]
  subtotal: string
  deliveryFee: string
  total: string
  depositTotal: string
  delivery: { enabled: boolean; pricingMode: DeliveryPricingMode }
  canOrder: boolean
}

export interface CartRequest {
  items: Array<{ productId: string; quantity: number }>
  startDate: string
  endDate: string
}

export interface CreateOrderRequest extends CartRequest {
  idempotencyKey: string
  delivery: DeliveryDetails
}

export type OrderSort = 'newest' | 'oldest' | 'delivery_asc' | 'delivery_desc'

export interface OrderQuery {
  status?: OrderStatus
  q?: string
  sort?: OrderSort
  page?: number
  pageSize?: number
}

export interface DeliverySettings {
  enabled: boolean
  pricingMode: DeliveryPricingMode
  fixedFee: string
  currency: string
  updatedAt: string | null
}

export interface GeocodeResult {
  label: string
  latitude: number
  longitude: number
  address: {
    street: string | null
    houseNumber: string | null
    city: string | null
    postcode: string | null
    countryCode: string | null
  }
}

export interface LatLng {
  latitude: number
  longitude: number
}
