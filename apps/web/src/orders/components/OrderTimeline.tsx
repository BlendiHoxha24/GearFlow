import { formatDateTime } from '../../lib/dates'
import { ORDER_PROGRESS, ORDER_STATUS_LABELS } from '../status'
import type { Order, OrderStatus } from '../types'

const TIMESTAMPS: Record<OrderStatus, keyof Order> = {
  PENDING: 'createdAt',
  CONFIRMED: 'confirmedAt',
  PREPARING: 'preparingAt',
  SHIPPED: 'shippedAt',
  DELIVERED: 'deliveredAt',
  CANCELLED: 'cancelledAt',
}

/** Progress of an order along the delivery path, with the time of each step. */
export function OrderTimeline({ order }: { order: Order }) {
  const reached = ORDER_PROGRESS.indexOf(order.status)
  const steps: OrderStatus[] =
    order.status === 'CANCELLED'
      ? [...ORDER_PROGRESS.filter((s) => order[TIMESTAMPS[s]] !== null), 'CANCELLED']
      : ORDER_PROGRESS

  return (
    <ol className="space-y-0" aria-label="Order progress">
      {steps.map((status, index) => {
        const time = order[TIMESTAMPS[status]] as string | null
        const done = order.status === 'CANCELLED' ? true : index <= reached
        const current = status === order.status
        const last = index === steps.length - 1
        const dot =
          status === 'CANCELLED'
            ? 'border-red-400 bg-red-400'
            : done
              ? 'border-forest-500 bg-forest-500'
              : 'border-navy-200 bg-white'
        return (
          <li key={status} className="relative flex gap-3 pb-5 last:pb-0" aria-current={current ? 'step' : undefined}>
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute top-4 left-[7px] h-full w-0.5 ${done && index < reached ? 'bg-forest-300' : 'bg-navy-100'}`}
              />
            )}
            <span aria-hidden="true" className={`relative mt-1 size-4 shrink-0 rounded-full border-2 ${dot}`} />
            <div className="min-w-0">
              <p className={`text-sm ${current ? 'font-semibold text-navy-900' : done ? 'text-navy-800' : 'text-navy-400'}`}>
                {ORDER_STATUS_LABELS[status]}
              </p>
              {time && <p className="text-xs text-navy-500">{formatDateTime(time)}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
