import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { BookingForm } from '../bookings/components/BookingForm'
import { AddToCart } from '../cart/components/AddToCart'
import { getProduct } from '../catalog/catalog-api'
import { ProductImage } from '../catalog/components/ProductImage'
import { StatusBadge } from '../catalog/components/StatusBadge'
import type { Product } from '../catalog/types'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { useApiQuery } from '../hooks/useApiQuery'
import { CATALOGUE_MAX_AGE_MS } from '../lib/query-cache'
import { formatPrice } from '../lib/format'
import { usePageMeta } from '../lib/page-meta'

export function ProductDetailsPage() {
  const { id = '' } = useParams()
  const product = useApiQuery(`product:${id}`, (signal) => getProduct(id, signal), { cacheMaxAgeMs: CATALOGUE_MAX_AGE_MS })

  const loaded = product.loading ? undefined : product.data
  const notFound = product.error?.status === 404
  usePageMeta({
    title: notFound ? 'Equipment not found' : (loaded?.name ?? 'Equipment'),
    description: loaded
      ? `Rent ${loaded.name} from ${formatPrice(loaded.dailyRate, loaded.currency)} per day. ${loaded.category.name}, with live availability.`
      : undefined,
    index: !notFound && loaded?.status !== 'INACTIVE',
  })

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <nav aria-label="Breadcrumb" className="text-sm text-navy-500">
            <Link to="/equipment" className="hover:text-navy-900">
              Equipment
            </Link>
            {product.data && !product.loading && (
              <>
                <span className="mx-2 text-navy-300">/</span>
                <Link
                  to={`/equipment?categoryId=${product.data.category.id}`}
                  className="hover:text-navy-900"
                >
                  {product.data.category.name}
                </Link>
              </>
            )}
          </nav>

          <div className="mt-6">
            {product.error ? (
              product.error.status === 404 ? (
                <EmptyState
                  pageTitle
                  title="Equipment not found"
                  description="This item doesn’t exist or is no longer available."
                  action={
                    <Link to="/equipment" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                      Browse all equipment
                    </Link>
                  }
                />
              ) : (
                <ErrorState
                  pageTitle
                  title="Couldn’t load this item"
                  message={product.error.message}
                  onRetry={product.reload}
                />
              )
            ) : product.loading || !product.data ? (
              <DetailsSkeleton />
            ) : (
              <ProductDetails product={product.data} />
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

function ProductDetails({ product }: { product: Product }) {
  const auth = useAuth()
  const isAdmin = auth.status === 'authenticated' && auth.user.role === 'ADMIN'
  const [selected, setSelected] = useState(0)
  const [period, setPeriod] = useState<{ startDate: string; endDate: string } | null>(null)
  const image = product.images[selected] ?? product.images[0]
  const subtitle = [product.brand, product.model].filter(Boolean).join(' · ')

  const specs: Array<[string, string]> = [
    ['Category', product.category.name],
    ...(product.brand ? [['Brand', product.brand] as [string, string]] : []),
    ...(product.model ? [['Model', product.model] as [string, string]] : []),
    ...(product.sku ? [['SKU', product.sku] as [string, string]] : []),
    ['Units available', String(product.quantity)],
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      {/* Gallery */}
      <div>
        <div className="aspect-[4/3] overflow-hidden rounded-3xl border border-navy-100 bg-sand-100">
          <ProductImage
            image={image}
            alt={product.name}
            sizes="(min-width: 1152px) 600px, (min-width: 1024px) 52vw, 92vw"
            priority
            className="size-full"
          />
        </div>
        {product.images.length > 1 && (
          <ul className="mt-4 grid grid-cols-5 gap-3" aria-label="Product photos">
            {product.images.map((img, i) => (
              <li key={img.id}>
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === selected}
                  className={`block aspect-square w-full overflow-hidden rounded-xl border-2 transition focus-visible:outline-2 focus-visible:outline-forest-500 ${
                    i === selected ? 'border-forest-500' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  <ProductImage image={img} alt="" className="size-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Info: next to the gallery and the details on wide screens, between them on phones */}
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="flex flex-wrap items-center gap-3">
          {subtitle && (
            <p className="text-sm font-medium text-navy-500">{subtitle}</p>
          )}
          {product.status !== 'ACTIVE' && <StatusBadge status={product.status} />}
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          {product.name}
        </h1>

        <div className="mt-6 rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
          <p>
            <span className="text-3xl font-semibold text-navy-900">
              {formatPrice(product.dailyRate, product.currency)}
            </span>
            <span className="text-navy-500"> per day</span>
          </p>
          <p className="mt-2 text-sm text-navy-500">
            {Number(product.depositAmount) > 0
              ? `Refundable deposit: ${formatPrice(product.depositAmount, product.currency)} per unit`
              : 'No deposit required'}
          </p>
          <div className="mt-6 border-t border-navy-100 pt-6">
            <BookingForm product={product} onPeriodChange={setPeriod} />
          </div>
          {product.status === 'ACTIVE' && (
            <div className="mt-6 border-t border-navy-100 pt-6">
              <AddToCart product={product} period={period} />
            </div>
          )}
          {isAdmin && (
            <Link
              to={`/admin/products/${product.id}/edit`}
              className="mt-4 inline-flex text-sm font-semibold text-forest-700 hover:text-forest-600"
            >
              Edit this product →
            </Link>
          )}
        </div>
      </div>

      {/* Details */}
      <div className="lg:col-start-1 lg:row-start-2">
        <dl className="divide-y divide-navy-100 border-y border-navy-100">
          {specs.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-navy-500">{label}</dt>
              <dd className="text-right font-medium text-navy-900">{value}</dd>
            </div>
          ))}
        </dl>

        {product.description && (
          <div className="mt-8">
            <h2 className="text-sm font-semibold text-navy-900">Description</h2>
            <p className="mt-2 leading-relaxed whitespace-pre-line text-navy-600">
              {product.description}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function DetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading equipment" className="grid gap-10 lg:grid-cols-2">
      <Skeleton className="aspect-[4/3] rounded-3xl" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  )
}
