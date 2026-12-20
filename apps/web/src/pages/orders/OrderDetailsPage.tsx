import { Link, useParams, useSearchParams } from 'react-router'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { formatDateTime, formatDay } from '../../lib/dates'
import { DeliveryAddressCard } from '../../orders/components/DeliveryAddressCard'
import { OrderItemsList } from '../../orders/components/OrderItemsList'
import { OrderStatusBadge } from '../../orders/components/OrderStatusBadge'
import { OrderTimeline } from '../../orders/components/OrderTimeline'
import { OrderTotals } from '../../orders/components/OrderTotals'
import { getOrder } from '../../orders/orders-api'
import { ORDER_STATUS_DESCRIPTIONS } from '../../orders/status'

const card = 'rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]'

/** A customer's own order. Other customers' orders are "not found" (enforced by the API). */
export function OrderDetailsPage() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const justPlaced = searchParams.get('placed') === '1'
  const order = useApiQuery(`order:${id}`, (signal) => getOrder(id, signal))

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <Link to="/orders" className="text-sm text-navy-500 hover:text-navy-900">
            ← My orders
          </Link>

          {order.error ? (
            <div className="mt-6">
              <ErrorState
                pageTitle
                title={order.error.status === 404 ? 'Order not found' : 'Couldn’t load this order'}
                message={order.error.status === 404 ? 'This order doesn’t exist or isn’t yours.' : order.error.message}
                onRetry={order.error.status === 404 ? undefined : order.reload}
              />
            </div>
          ) : !order.data ? (
            <div role="status" aria-label="Loading order" className="mt-6 space-y-4">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-64 rounded-2xl" />
            </div>
          ) : (
            <>
              {justPlaced && (
                <div role="status" className="mt-6 flex items-start gap-4 rounded-2xl border border-forest-200 bg-forest-50 p-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-forest-600 text-white">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <div>
                    <p className="font-semibold text-forest-900">Thank you, your order {order.data.reference} is placed!</p>
                    <p className="mt-1 text-sm text-forest-800">
                      We’ll confirm it shortly and deliver on {formatDay(order.data.startDate)}. You pay on delivery.
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <h1 className="font-mono text-2xl font-semibold tracking-tight text-navy-900">{order.data.reference}</h1>
                <OrderStatusBadge status={order.data.status} />
              </div>
              <p className="mt-1 text-sm text-navy-500">
                Placed {formatDateTime(order.data.createdAt)} · {ORDER_STATUS_DESCRIPTIONS[order.data.status]}
              </p>

              <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="space-y-6">
                  <section className={card}>
                    <h2 className="font-semibold text-navy-900">Items</h2>
                    <div className="mt-4">
                      <OrderItemsList items={order.data.items} />
                    </div>
                    <OrderTotals {...order.data} className="mt-6 border-t border-navy-50 pt-4" />
                  </section>
                  {order.data.delivery && <DeliveryAddressCard delivery={order.data.delivery} showMap />}
                </div>

                <aside className="space-y-6">
                  <section className={card}>
                    <h2 className="font-semibold text-navy-900">Delivery</h2>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-navy-500">Delivery date</dt>
                        <dd className="font-medium text-navy-900">{formatDay(order.data.startDate)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-navy-500">Last rental day</dt>
                        <dd className="font-medium text-navy-900">{formatDay(order.data.endDate)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-navy-500">Payment</dt>
                        <dd className="font-medium text-navy-900">On delivery</dd>
                      </div>
                    </dl>
                  </section>
                  <section className={card}>
                    <h2 className="mb-4 font-semibold text-navy-900">Status</h2>
                    <OrderTimeline order={order.data} />
                  </section>
                  <p className="text-xs text-navy-500">
                    Need to change or cancel this order? Please contact the rental team and mention {order.data.reference}.
                  </p>
                </aside>
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
