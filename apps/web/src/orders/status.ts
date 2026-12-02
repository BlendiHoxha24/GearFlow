import type { OrderStatus } from './types'

export const ORDER_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED']

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  SHIPPED: 'On the way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}

export const ORDER_STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  PENDING: 'We have received your order and will confirm it shortly.',
  CONFIRMED: 'Your order is confirmed and the equipment is reserved for you.',
  PREPARING: 'We are preparing your equipment for delivery.',
  SHIPPED: 'Your equipment is on its way.',
  DELIVERED: 'Your equipment has been delivered.',
  CANCELLED: 'This order was cancelled.',
}

/** Button labels for admin status changes. */
export const ORDER_TRANSITION_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Mark as pending',
  CONFIRMED: 'Confirm order',
  PREPARING: 'Start preparing',
  SHIPPED: 'Mark as shipped',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order',
}

/** The normal delivery path, used for the progress timeline. */
export const ORDER_PROGRESS: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED']

export function isOrderStatus(value: string | null): value is OrderStatus {
  return value !== null && (ORDER_STATUSES as string[]).includes(value)
}
