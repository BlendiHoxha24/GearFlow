import type { Paginated } from '../catalog/types'
import { apiRequest, recordId, toQueryString } from '../lib/api'
import type { CreateOrderResult, Payment, PaymentsConfig, PaymentStatus } from './types'

export function getPaymentsConfig(signal?: AbortSignal) {
  return apiRequest<PaymentsConfig>('/payments/config', { signal })
}

/** Only the booking ID is sent; the server determines the amount. */
export function createPayPalOrder(bookingId: string) {
  return apiRequest<CreateOrderResult>('/payments/paypal/create-order', {
    method: 'POST',
    body: { bookingId },
  })
}

export function capturePayPalOrder(orderId: string) {
  return apiRequest<Payment>('/payments/paypal/capture-order', { method: 'POST', body: { orderId } })
}

export function cancelPayPalOrder(orderId: string) {
  return apiRequest<Payment>('/payments/paypal/cancel-order', { method: 'POST', body: { orderId } })
}

/** Development only: records a simulated payment. No PayPal, no real money. */
export function completeTestPayment(bookingId: string) {
  return apiRequest<Payment>('/payments/demo/complete', { method: 'POST', body: { bookingId } })
}

export async function getPayment(paymentId: string, signal?: AbortSignal) {
  return apiRequest<Payment>(`/payments/${recordId(paymentId)}`, { signal })
}

export function listPayments(
  query: { status?: PaymentStatus; bookingId?: string; page?: number; pageSize?: number },
  signal?: AbortSignal,
) {
  return apiRequest<Paginated<Payment>>(`/payments${toQueryString({ ...query })}`, { signal })
}
