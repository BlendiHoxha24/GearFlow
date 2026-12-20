import { Link, useSearchParams } from 'react-router'
import { updateQueryParams } from '../../catalog/query-params'
import { ProductImage } from '../../catalog/components/ProductImage'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { formatDate, formatPrice } from '../../lib/format'
import { formatDayRange } from '../../lib/dates'
import { OrderStatusBadge, OrderStatusTabs } from '../../orders/components/OrderStatusBadge'
import { listOrders } from '../../orders/orders-api'
import { isOrderStatus, ORDER_STATUS_LABELS } from '../../orders/status'

const PAGE_SIZE = 10

/** The signed-in customer's delivery orders (the API only ever returns their own). */
export function MyOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const status = isOrderStatus(rawStatus) ? rawStatus : undefined
  const pageParam = Number(searchParams.get('page'))
  const page = Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1
  const query = { status, page, pageSize: PAGE_SIZE, sort: 'newest' as const }
  const orders = useApiQuery(JSON.stringify(query), (signal) => listOrders(query, signal))

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-4xl px-6 py-12">
          <p className="text-sm font-semibold text-forest-600">Home delivery</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900">My orders</h1>

          <div className="mt-8">
            <OrderStatusTabs value={status} onChange={(next) => setSearchParams(updateQueryParams(searchParams, { status: next }), { preventScrollReset: true })} />
          </div>

          <div className="mt-6">
            {orders.error ? (
              <ErrorState message={orders.error.message} onRetry={orders.reload} />
            ) : !orders.data ? (
              <div role="status" aria-label="Loading orders" className="space-y-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-28 rounded-2xl" />
                ))}
              </div>
            ) : orders.data.items.length === 0 ? (
              <EmptyState
                title={status ? `No ${ORDER_STATUS_LABELS[status].toLowerCase()} orders` : 'No delivery orders yet'}
                description={status ? 'Try another status filter.' : 'Orders you place for home delivery will appear here.'}
                action={
                  <Link to="/equipment" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                    Browse equipment
                  </Link>
                }
              />
            ) : (
              <div className={orders.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={orders.loading}>
                <ul className="space-y-3">
                  {orders.data.items.map((order) => (
                    <li key={order.id}>
                      <Link
                        to={`/orders/${order.id}`}
                        className="flex flex-col gap-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 sm:flex-row sm:items-center"
                      >
                        <div className="flex shrink-0 -space-x-3">
                          {order.items.slice(0, 3).map((item) => (
                            <ProductImage
                              key={item.id}
                              image={item.product.images[0]}
                              alt={item.productName}
                              className="size-14 rounded-xl border-2 border-white"
                            />
                          ))}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-sm font-semibold text-navy-900">{order.reference}</p>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <p className="mt-1 truncate text-sm text-navy-600">
                            {order.items.map((item) => `${item.quantity} × ${item.productName}`).join(', ')}
                          </p>
                          <p className="mt-0.5 text-xs text-navy-500">
                            Delivery {formatDayRange(order.startDate, order.endDate)} · ordered {formatDate(order.createdAt)}
                          </p>
                        </div>
                        <p className="font-semibold text-navy-900 tabular-nums sm:text-right">
                          {formatPrice(order.total, order.currency)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  <Pagination
                    meta={orders.data.meta}
                    itemLabel="orders"
                    onPageChange={(next) => setSearchParams(updateQueryParams(searchParams, { page: next }))}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
