import type { Paginated } from '../catalog/types'
import { apiRequest, recordId, toQueryString } from '../lib/api'
import type {
  CartRequest,
  CreateOrderRequest,
  DeliverySettings,
  GeocodeResult,
  Order,
  OrderQuery,
  OrderQuote,
  OrderStatus,
} from './types'

/** Prices a cart on the server. Only products, quantities and dates are sent. */
export function quoteOrder(cart: CartRequest, signal?: AbortSignal) {
  return apiRequest<OrderQuote>('/orders/quote', {
    method: 'POST',
    body: { ...cart, items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
    signal,
  })
}

/** The server recalculates every price; no amounts are sent. */
export function createOrder(order: CreateOrderRequest) {
  return apiRequest<Order>('/orders', { method: 'POST', body: { ...order } })
}

export function listOrders(query: OrderQuery, signal?: AbortSignal) {
  return apiRequest<Paginated<Order>>(`/orders${toQueryString({ ...query })}`, { signal })
}

export async function getOrder(id: string, signal?: AbortSignal) {
  return apiRequest<Order>(`/orders/${recordId(id)}`, { signal })
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  return apiRequest<Order>(`/orders/${recordId(id)}/status`, { method: 'PATCH', body: { status } })
}

export function getDeliverySettings(signal?: AbortSignal) {
  return apiRequest<DeliverySettings>('/delivery/settings', { signal })
}

export function updateDeliverySettings(settings: { enabled: boolean; fixedFee: string }) {
  return apiRequest<DeliverySettings>('/delivery/settings', { method: 'PUT', body: settings })
}

/** Explicit address search (never called while typing, per the provider's usage policy). */
export function searchAddress(q: string, signal?: AbortSignal) {
  return apiRequest<{ items: GeocodeResult[] }>(`/geocoding/search${toQueryString({ q })}`, { signal })
}

export function reverseGeocode(latitude: number, longitude: number, signal?: AbortSignal) {
  return apiRequest<{ result: GeocodeResult | null }>(
    `/geocoding/reverse${toQueryString({ latitude, longitude })}`,
    { signal },
  )
}
