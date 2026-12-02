import type { Cart } from '../cart/cart-store'
import { localToday, validatePeriod, type PeriodErrors } from '../bookings/estimate'
import { useApiQuery, type ApiQuery } from '../hooks/useApiQuery'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { quoteOrder } from './orders-api'
import type { OrderQuote } from './types'

/**
 * Server-side price quote for the cart. Quantity changes are debounced so that
 * clicking "+" a few times sends one request. Returns no quote until the
 * cart has items and a valid rental period.
 */
export function useOrderQuote(cart: Cart, delay = 350): {
  quote: ApiQuery<OrderQuote | null>
  periodErrors: PeriodErrors
  ready: boolean
} {
  const periodErrors = validatePeriod(cart.startDate, cart.endDate, localToday())
  const ready = cart.items.length > 0 && !periodErrors.startDate && !periodErrors.endDate
  const request = ready
    ? {
        items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        startDate: cart.startDate,
        endDate: cart.endDate,
      }
    : null
  const key = useDebouncedValue(JSON.stringify(request), delay)
  const quote = useApiQuery<OrderQuote | null>(`quote:${key}`, (signal) => {
    const body = JSON.parse(key) as Parameters<typeof quoteOrder>[0] | null
    return body ? quoteOrder(body, signal) : Promise.resolve(null)
  })
  return { quote, periodErrors, ready }
}
