import { Link } from 'react-router'
import { ProductImage } from '../../catalog/components/ProductImage'
import { formatCount, formatPrice } from '../../lib/format'
import type { TopProduct } from '../types'

/**
 * Ranked meter list: name, a thin bar and the figures per row. Bars share one
 * scale (the busiest product on the page), drawn in the data hue on a lighter
 * track from the same ramp.
 */
export function TopProductsList({ items, currency }: { items: TopProduct[]; currency: string }) {
  const max = Math.max(1, ...items.map((i) => i.bookings))
  return (
    <ol className="space-y-4">
      {items.map((item) => (
        <li key={item.product.id} className="flex items-start gap-3">
          <span className="w-6 shrink-0 pt-2.5 text-right text-sm font-medium text-navy-400 tabular-nums">{item.rank}</span>
          <ProductImage
            image={item.product.image ? { id: item.product.id, sortOrder: 0, ...item.product.image } : undefined}
            alt={item.product.name}
            className="size-10 shrink-0 rounded-lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <Link
                to={`/admin/products/${item.product.id}/edit`}
                className="line-clamp-2 text-sm font-medium text-navy-900 hover:text-forest-700"
              >
                {item.product.name}
              </Link>
              <span className="shrink-0 text-sm font-semibold text-navy-900 tabular-nums">
                {formatCount(item.bookings)}
                <span className="font-normal text-navy-500"> {item.bookings === 1 ? 'booking' : 'bookings'}</span>
              </span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-forest-100"
              role="meter"
              aria-label={`${item.product.name}: ${item.bookings} bookings`}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={item.bookings}
            >
              <div className="h-full rounded-full bg-forest-500" style={{ width: `${(item.bookings / max) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-navy-500">
              {item.product.category} · {formatCount(item.units)} {item.units === 1 ? 'unit' : 'units'} ·{' '}
              {formatPrice(item.bookedValue, currency)} booked
              {item.product.status === 'INACTIVE' ? ' · inactive' : ''}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
