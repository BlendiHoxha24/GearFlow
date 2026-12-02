import { formatPrice } from '../../lib/format'

/** Products subtotal, delivery fee and grand total, always as calculated by the server. */
export function OrderTotals({
  subtotal,
  deliveryFee,
  total,
  depositTotal,
  currency,
  days,
  className = '',
}: {
  subtotal: string
  deliveryFee: string
  total: string
  depositTotal: string
  currency: string
  days?: number
  className?: string
}) {
  return (
    <dl className={`space-y-2 text-sm ${className}`}>
      <div className="flex justify-between gap-4 text-navy-600">
        <dt>
          Products subtotal
          {days !== undefined && (
            <span className="text-navy-400">
              {' '}
              · {days} {days === 1 ? 'day' : 'days'}
            </span>
          )}
        </dt>
        <dd className="tabular-nums">{formatPrice(subtotal, currency)}</dd>
      </div>
      <div className="flex justify-between gap-4 text-navy-600">
        <dt>Delivery fee</dt>
        <dd className="tabular-nums">{Number(deliveryFee) === 0 ? 'Free' : formatPrice(deliveryFee, currency)}</dd>
      </div>
      <div className="flex justify-between gap-4 border-t border-navy-900/10 pt-3 text-base font-semibold text-navy-900">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatPrice(total, currency)}</dd>
      </div>
      {Number(depositTotal) > 0 && (
        <div className="flex justify-between gap-4 text-xs text-navy-500">
          <dt>Refundable deposit, collected on delivery (not included)</dt>
          <dd className="tabular-nums">{formatPrice(depositTotal, currency)}</dd>
        </div>
      )}
    </dl>
  )
}
