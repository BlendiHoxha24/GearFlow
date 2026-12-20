import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { addDays, localToday, MAX_ADVANCE_DAYS } from '../../bookings/estimate'
import {
  removeFromCart,
  setCartPeriod,
  setCartQuantity,
  useCart,
  type CartItem,
} from '../../cart/cart-store'
import { ProductImage } from '../../catalog/components/ProductImage'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { EmptyState, Skeleton } from '../../components/ui/States'
import { formatPrice } from '../../lib/format'
import { OrderTotals } from '../../orders/components/OrderTotals'
import type { QuoteItem } from '../../orders/types'
import { useOrderQuote } from '../../orders/useOrderQuote'

const dateInput =
  'mt-1.5 block w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 shadow-[0_1px_2px_rgba(11,26,44,0.04)] outline-none transition hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100 aria-[invalid=true]:border-red-400'

export function CartPage() {
  const cart = useCart()
  const auth = useAuth()
  const navigate = useNavigate()
  const today = localToday()
  const { quote, periodErrors, ready } = useOrderQuote(cart)
  const quoteData = ready ? quote.data : undefined
  const quoteFor = (productId: string) => quoteData?.items.find((item) => item.productId === productId)
  const periodError = cart.startDate || cart.endDate ? (periodErrors.startDate ?? periodErrors.endDate) : undefined

  if (cart.items.length === 0) {
    return (
      <Shell>
        <EmptyState
          title="Your delivery cart is empty"
          description="Add equipment from the catalogue and we'll deliver it to your door."
          action={
            <Link
              to="/equipment"
              className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-sand-50 hover:bg-navy-800"
            >
              Browse equipment
            </Link>
          }
        />
      </Shell>
    )
  }

  const canCheckout = Boolean(quoteData?.canOrder) && !quote.loading

  return (
    <Shell>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
            <h2 className="font-semibold text-navy-900">Rental period</h2>
            <p className="mt-1 text-sm text-navy-500">
              We deliver on the first day. All items in the order share this period.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cart-start" className="text-sm font-medium text-navy-800">
                  Delivery date
                </label>
                <input
                  id="cart-start"
                  type="date"
                  className={dateInput}
                  min={today}
                  max={addDays(today, MAX_ADVANCE_DAYS)}
                  value={cart.startDate}
                  aria-invalid={periodErrors.startDate && cart.startDate ? true : undefined}
                  onChange={(e) => {
                    const start = e.target.value
                    setCartPeriod(start, !cart.endDate || cart.endDate < start ? start : cart.endDate)
                  }}
                />
              </div>
              <div>
                <label htmlFor="cart-end" className="text-sm font-medium text-navy-800">
                  Last rental day
                </label>
                <input
                  id="cart-end"
                  type="date"
                  className={dateInput}
                  min={cart.startDate || today}
                  value={cart.endDate}
                  aria-invalid={periodErrors.endDate && cart.endDate ? true : undefined}
                  onChange={(e) => setCartPeriod(cart.startDate, e.target.value)}
                />
              </div>
            </div>
            {periodError && (
              <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                {periodError}
              </p>
            )}
          </section>

          <section aria-labelledby="cart-items" className="rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
            <h2 id="cart-items" className="border-b border-navy-50 px-6 py-4 font-semibold text-navy-900">
              Items ({cart.items.length})
            </h2>
            <ul className="divide-y divide-navy-50">
              {cart.items.map((item) => (
                <CartLine key={item.productId} item={item} quote={quoteFor(item.productId)} currency={quoteData?.currency} />
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-navy-900">Order summary</h2>
              {quote.loading && ready && <Spinner className="size-4" />}
            </div>
            <div className="mt-4" aria-live="polite">
              {!ready ? (
                <p className="text-sm text-navy-500">Choose your rental dates to see prices and availability.</p>
              ) : quote.error ? (
                <Alert>{quote.error.message}</Alert>
              ) : !quoteData ? (
                <div className="space-y-2">
                  <Skeleton className="h-4" />
                  <Skeleton className="h-4" />
                  <Skeleton className="h-6" />
                </div>
              ) : (
                <>
                  <OrderTotals {...quoteData} />
                  {!quoteData.delivery.enabled && (
                    <div className="mt-4">
                      <Alert>Home delivery isn’t available at the moment. Please try again later.</Alert>
                    </div>
                  )}
                  {quoteData.delivery.enabled && !quoteData.canOrder && (
                    <p className="mt-4 text-sm text-red-700">
                      Some items aren’t available for these dates. Adjust the quantities or dates to continue.
                    </p>
                  )}
                </>
              )}
            </div>
            <Button
              type="button"
              className="mt-6 w-full"
              disabled={!canCheckout}
              onClick={() =>
                auth.status === 'authenticated'
                  ? navigate('/checkout')
                  : navigate('/login', { state: { from: '/checkout' } })
              }
            >
              {auth.status === 'authenticated' ? 'Continue to checkout' : 'Sign in to check out'}
            </Button>
            <p className="mt-3 text-center text-xs text-navy-400">Prices are confirmed by our server at checkout.</p>
          </section>
        </aside>
      </div>
    </Shell>
  )
}

function CartLine({ item, quote, currency = 'EUR' }: { item: CartItem; quote?: QuoteItem; currency?: string }) {
  const max = Math.max(1, Math.min(item.stock, quote?.stock ?? item.stock, 100))
  return (
    <li className="flex gap-4 p-5 sm:p-6">
      <ProductImage
        image={item.image ? { id: item.productId, sortOrder: 0, ...item.image } : undefined}
        alt={item.name}
        className="size-20 shrink-0 rounded-xl"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/equipment/${item.productId}`} className="font-semibold text-navy-900 hover:text-forest-700">
              {quote?.name ?? item.name}
            </Link>
            {quote?.dailyRate && (
              <p className="text-sm text-navy-500">{formatPrice(quote.dailyRate, currency)} per day</p>
            )}
          </div>
          <p className="font-semibold text-navy-900 tabular-nums">
            {quote?.lineTotal ? formatPrice(quote.lineTotal, currency) : ''}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl border border-navy-200" role="group" aria-label={`Quantity of ${item.name}`}>
            <button
              type="button"
              className="px-3 py-1.5 text-navy-700 hover:bg-sand-100 disabled:opacity-40"
              onClick={() => setCartQuantity(item.productId, item.quantity - 1)}
              disabled={item.quantity <= 1}
              aria-label={`Decrease quantity of ${item.name}`}
            >
              −
            </button>
            <span className="min-w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className="px-3 py-1.5 text-navy-700 hover:bg-sand-100 disabled:opacity-40"
              onClick={() => setCartQuantity(item.productId, item.quantity + 1)}
              disabled={item.quantity >= max}
              aria-label={`Increase quantity of ${item.name}`}
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => removeFromCart(item.productId)}
            className="text-sm font-medium text-red-700 hover:text-red-600"
          >
            Remove
          </button>
        </div>
        {quote?.problem && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {quote.message}
          </p>
        )}
      </div>
    </li>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-sm font-semibold text-forest-600">Home delivery</p>
          <h1 className="mt-1 mb-8 text-3xl font-semibold tracking-tight text-navy-900">Your delivery cart</h1>
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
