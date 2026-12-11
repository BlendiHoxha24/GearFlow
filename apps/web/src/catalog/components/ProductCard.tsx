import { Link } from 'react-router'
import { formatPrice } from '../../lib/format'
import type { Product } from '../types'
import { ProductImage } from './ProductImage'

/** `priority`: the card is visible without scrolling (first row), so its photo loads first. */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const subtitle = [product.brand, product.model].filter(Boolean).join(' · ')

  return (
    <Link
      to={`/equipment/${product.id}`}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-[0_18px_40px_-24px_rgba(11,26,44,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sand-100">
        <ProductImage
          image={product.images[0]}
          alt={product.name}
          sizes="(min-width: 1152px) 352px, (min-width: 1024px) 31vw, (min-width: 640px) 46vw, 92vw"
          priority={priority}
          className="size-full transition duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-navy-700 shadow-sm backdrop-blur">
          {product.category.name}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {subtitle && (
          <p className="truncate text-xs font-medium tracking-wide text-forest-700 uppercase">
            {subtitle}
          </p>
        )}
        <h3 className="mt-1 line-clamp-2 font-semibold text-navy-900">{product.name}</h3>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p>
            <span className="text-lg font-semibold text-navy-900">
              {formatPrice(product.dailyRate, product.currency)}
            </span>
            <span className="text-sm text-navy-500"> / day</span>
          </p>
          <span className="text-xs text-navy-400">
            {product.quantity} {product.quantity === 1 ? 'unit' : 'units'}
          </span>
        </div>
      </div>
    </Link>
  )
}
