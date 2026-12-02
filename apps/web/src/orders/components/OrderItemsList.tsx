import { Link } from 'react-router'
import { BookingStatusBadge } from '../../bookings/components/BookingStatusBadge'
import { ProductImage } from '../../catalog/components/ProductImage'
import { formatPrice } from '../../lib/format'
import type { OrderItem } from '../types'

/** Ordered products with the price and quantity at the time of ordering. */
export function OrderItemsList({ items, admin = false }: { items: OrderItem[]; admin?: boolean }) {
  return (
    <ul className="divide-y divide-navy-50">
      {items.map((item) => (
        <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
          <ProductImage image={item.product.images[0]} alt={item.productName} className="size-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link to={`/equipment/${item.productId}`} className="font-medium text-navy-900 hover:text-forest-700">
                  {item.productName}
                </Link>
                <p className="text-sm text-navy-500">
                  {item.quantity} × {formatPrice(item.dailyRate, item.currency)} per day × {item.days}{' '}
                  {item.days === 1 ? 'day' : 'days'}
                </p>
                {admin && (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-navy-500">
                    {item.productSku && <span className="font-mono">{item.productSku}</span>}
                    <Link to={`/admin/bookings/${item.booking.id}`} className="font-mono text-forest-700 hover:text-forest-600">
                      {item.booking.reference}
                    </Link>
                    <BookingStatusBadge status={item.booking.status} />
                  </p>
                )}
              </div>
              <p className="shrink-0 font-medium text-navy-900 tabular-nums">{formatPrice(item.lineTotal, item.currency)}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
