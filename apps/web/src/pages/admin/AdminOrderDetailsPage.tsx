import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { formatDateTime, formatDay } from '../../lib/dates'
import { DeliveryAddressCard } from '../../orders/components/DeliveryAddressCard'
import { OrderItemsList } from '../../orders/components/OrderItemsList'
import { OrderStatusBadge } from '../../orders/components/OrderStatusBadge'
import { OrderTimeline } from '../../orders/components/OrderTimeline'
import { OrderTotals } from '../../orders/components/OrderTotals'
import { getOrder, updateOrderStatus } from '../../orders/orders-api'
import { ORDER_TRANSITION_LABELS } from '../../orders/status'
import type { Order, OrderStatus } from '../../orders/types'

const card = 'rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]'

export function AdminOrderDetailsPage() {
  const { id = '' } = useParams()
  const loaded = useApiQuery(`admin-order:${id}`, (signal) => getOrder(id, signal))
  const [updated, setUpdated] = useState<Order>()
  const order = updated?.id === id ? updated : loaded.data

  return (
    <div>
      <Link to="/admin/orders" className="text-sm text-navy-500 hover:text-navy-900">
        ← All orders
      </Link>
      {loaded.error && !order ? (
        <div className="mt-6">
          <ErrorState
            pageTitle
            title={loaded.error.status === 404 ? 'Order not found' : 'Couldn’t load this order'}
            message={loaded.error.message}
            onRetry={loaded.error.status === 404 ? undefined : loaded.reload}
          />
        </div>
      ) : !order ? (
        <div role="status" aria-label="Loading order" className="mt-6 space-y-4">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-navy-900">{order.reference}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-navy-500">
            Placed {formatDateTime(order.createdAt)} · delivery on {formatDay(order.startDate)}, rental until{' '}
            {formatDay(order.endDate)}
          </p>

          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="space-y-6">
              <section className={card}>
                <h2 className="font-semibold text-navy-900">Products</h2>
                <div className="mt-4">
                  <OrderItemsList items={order.items} admin />
                </div>
                <OrderTotals {...order} className="mt-6 border-t border-navy-50 pt-4" />
              </section>
              {order.delivery && <DeliveryAddressCard delivery={order.delivery} showMap title="Delivery address and location" />}
            </div>

            <aside className="space-y-6">
              <StatusActions order={order} onUpdated={setUpdated} />
              <section className={card}>
                <h2 className="font-semibold text-navy-900">Customer account</h2>
                <p className="mt-3 text-sm font-medium text-navy-900">
                  {order.customer.firstName} {order.customer.lastName}
                </p>
                <a href={`mailto:${order.customer.email}`} className="text-sm text-forest-700 hover:text-forest-600">
                  {order.customer.email}
                </a>
              </section>
              <section className={card}>
                <h2 className="mb-4 font-semibold text-navy-900">History</h2>
                <OrderTimeline order={order} />
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

function StatusActions({ order, onUpdated }: { order: Order; onUpdated: (order: Order) => void }) {
  const [busy, setBusy] = useState<OrderStatus>()
  const [error, setError] = useState<string>()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const forward = order.allowedTransitions.filter((s) => s !== 'CANCELLED')
  const canCancel = order.allowedTransitions.includes('CANCELLED')

  async function change(status: OrderStatus) {
    setBusy(status)
    setError(undefined)
    try {
      onUpdated(await updateOrderStatus(order.id, status))
      setConfirmCancel(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The status could not be changed. Please try again.')
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <section className={card} aria-labelledby="order-status-actions">
      <h2 id="order-status-actions" className="font-semibold text-navy-900">
        Order status
      </h2>
      {error && !confirmCancel && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {order.allowedTransitions.length === 0 ? (
        <p className="mt-3 text-sm text-navy-500">
          {order.status === 'DELIVERED'
            ? 'Delivered. Returns are recorded on each booking.'
            : order.status === 'CANCELLED'
              ? 'This order was cancelled and its units were released.'
              : 'No status changes are possible right now.'}
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {forward.map((status) => (
            <Button
              key={status}
              type="button"
              className="w-full"
              loading={busy === status}
              loadingText="Updating…"
              disabled={busy !== undefined}
              onClick={() => void change(status)}
            >
              {ORDER_TRANSITION_LABELS[status]}
            </Button>
          ))}
          {canCancel && (
            <Button
              type="button"
              variant="secondary"
              className="w-full text-red-700"
              disabled={busy !== undefined}
              onClick={() => {
                setError(undefined)
                setConfirmCancel(true)
              }}
            >
              Cancel order
            </Button>
          )}
        </div>
      )}
      <p className="mt-4 text-xs text-navy-500">
        Confirming or cancelling also confirms or releases the reserved equipment. Marking as delivered hands the
        equipment over once the rental period has started.
      </p>
      <ConfirmDialog
        open={confirmCancel}
        title={`Cancel ${order.reference}?`}
        description="The reserved equipment is released for other customers. This can’t be undone."
        confirmLabel="Cancel order"
        dismissLabel="Keep order"
        busy={busy === 'CANCELLED'}
        error={confirmCancel ? error : undefined}
        onConfirm={() => void change('CANCELLED')}
        onClose={() => setConfirmCancel(false)}
      />
    </section>
  )
}
