import { Link, useSearchParams } from 'react-router'
import { SearchInput } from '../../catalog/components/SearchInput'
import { updateQueryParams } from '../../catalog/query-params'
import { FilterSelect } from '../../components/ui/FormControls'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { useClampedPage } from '../../hooks/useClampedPage'
import { formatDateTime, formatDayRange } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { OrderStatusBadge, OrderStatusTabs } from '../../orders/components/OrderStatusBadge'
import { listOrders } from '../../orders/orders-api'
import { isOrderStatus } from '../../orders/status'
import type { OrderQuery } from '../../orders/types'

const PAGE_SIZE = 20
const SORTS = [
  { value: 'newest', label: 'Newest orders' },
  { value: 'delivery_asc', label: 'Delivery: soonest' },
  { value: 'delivery_desc', label: 'Delivery: latest' },
  { value: 'oldest', label: 'Oldest orders' },
] as const

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const rawSort = searchParams.get('sort')
  const pageParam = Number(searchParams.get('page'))
  const query: OrderQuery = {
    status: isOrderStatus(rawStatus) ? rawStatus : undefined,
    q: searchParams.get('q')?.trim().slice(0, 100) || undefined,
    sort: SORTS.find((s) => s.value === rawSort)?.value ?? 'newest',
    page: Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1,
    pageSize: PAGE_SIZE,
  }
  const orders = useApiQuery(JSON.stringify(query), (signal) => listOrders(query, signal))
  const update = (changes: Record<string, string | number | undefined>) =>
    setSearchParams(updateQueryParams(searchParams, changes), { preventScrollReset: !('page' in changes) })
  useClampedPage(orders.data?.meta, (page) => update({ page }))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Delivery orders</h1>
          <p className="mt-1 text-sm text-navy-500">
            {orders.data ? `${orders.data.meta.total} matching` : 'Review, prepare and deliver orders'}
          </p>
        </div>
        <Link to="/admin/delivery" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
          Delivery fee settings →
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        <OrderStatusTabs value={query.status} onChange={(status) => update({ status })} />
        <div className="flex flex-col gap-3 md:flex-row">
          <SearchInput
            value={query.q ?? ''}
            onSearch={(q) => update({ q })}
            placeholder="Search reference, customer, phone, city or street"
            label="Search orders"
            className="md:flex-1"
          />
          <FilterSelect
            label="Sort by"
            value={query.sort}
            onChange={(e) => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>

      <div className="mt-6">
        {orders.error ? (
          <ErrorState message={orders.error.message} onRetry={orders.reload} />
        ) : !orders.data ? (
          <div role="status" aria-label="Loading orders" className="space-y-2 rounded-2xl border border-navy-100 bg-white p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : orders.data.items.length === 0 ? (
          <EmptyState
            title="No orders found"
            description={query.status || query.q ? 'Try another filter or search.' : 'New delivery orders will appear here.'}
          />
        ) : (
          <div className={orders.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={orders.loading}>
            <div className="relative overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-navy-100 bg-sand-50 text-xs font-medium tracking-wide text-navy-500 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">Order</th>
                    <th scope="col" className="px-4 py-3">Customer</th>
                    <th scope="col" className="px-4 py-3">Deliver to</th>
                    <th scope="col" className="px-4 py-3">Items</th>
                    <th scope="col" className="px-4 py-3">Rental</th>
                    <th scope="col" className="px-4 py-3 text-right">Total</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-50">
                  {orders.data.items.map((order) => (
                    <tr key={order.id} className="transition hover:bg-sand-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="font-mono text-xs font-semibold text-navy-900 hover:text-forest-700"
                        >
                          {order.reference}
                        </Link>
                        <p className="text-xs text-navy-400">{formatDateTime(order.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-navy-900">
                          {order.customer.firstName} {order.customer.lastName}
                        </p>
                        <p className="text-xs text-navy-500">{order.customer.email}</p>
                      </td>
                      <td className="max-w-56 px-4 py-3">
                        {order.delivery ? (
                          <>
                            <p className="truncate text-navy-800">
                              {order.delivery.street} {order.delivery.houseNumber}
                            </p>
                            <p className="text-xs text-navy-500">
                              {order.delivery.city}
                              {order.delivery.latitude !== null && ' · pin set'}
                            </p>
                          </>
                        ) : (
                          <span className="text-navy-400">–</span>
                        )}
                      </td>
                      <td className="max-w-56 px-4 py-3">
                        <p className="truncate text-navy-800">
                          {order.items.map((item) => `${item.quantity} × ${item.productName}`).join(', ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-navy-600">
                        {formatDayRange(order.startDate, order.endDate)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <p className="font-medium text-navy-900 tabular-nums">{formatPrice(order.total, order.currency)}</p>
                        <p className="text-xs text-navy-500 tabular-nums">
                          incl. {formatPrice(order.deliveryFee, order.currency)} delivery
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <OrderStatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6">
              <Pagination meta={orders.data.meta} itemLabel="orders" onPageChange={(page) => update({ page })} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
