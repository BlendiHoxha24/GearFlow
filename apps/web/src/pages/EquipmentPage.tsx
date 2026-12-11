import { useSearchParams } from 'react-router'
import { listCategories, listProducts } from '../catalog/catalog-api'
import { PriceFilter } from '../catalog/components/PriceFilter'
import { ProductCard } from '../catalog/components/ProductCard'
import { SearchInput } from '../catalog/components/SearchInput'
import { parseProductQuery, updateQueryParams } from '../catalog/query-params'
import { PRODUCT_SORTS } from '../catalog/types'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { FilterSelect } from '../components/ui/FormControls'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { useApiQuery } from '../hooks/useApiQuery'
import { CATALOGUE_MAX_AGE_MS } from '../lib/query-cache'

const PAGE_SIZE = 12

export function EquipmentPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = { ...parseProductQuery(searchParams), pageSize: PAGE_SIZE }
  const queryKey = JSON.stringify(query)

  const products = useApiQuery(queryKey, (signal) => listProducts(query, signal), { cacheMaxAgeMs: CATALOGUE_MAX_AGE_MS })
  const categories = useApiQuery('categories', (signal) => listCategories(signal), { cacheMaxAgeMs: CATALOGUE_MAX_AGE_MS })

  const update = (changes: Record<string, string | number | undefined>) =>
    setSearchParams(updateQueryParams(searchParams, changes))

  const hasFilters = Boolean(query.q || query.categoryId || query.minPrice || query.maxPrice)
  const resetKey = hasFilters ? 'filtered' : 'clear'

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-navy-900/5 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-12">
            <p className="text-sm font-semibold text-forest-600">Equipment</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
              Find the right gear
            </h1>
            <p className="mt-3 max-w-2xl text-navy-500">
              Browse rental equipment by category, brand or model, with clear daily rates.
            </p>

            {/* Filters */}
            <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-start">
              <SearchInput
                key={`q-${resetKey}`}
                value={query.q ?? ''}
                onSearch={(q) => update({ q })}
                placeholder="Search by name, brand or model"
                label="Search equipment"
                className="lg:flex-1"
              />
              <div className="flex flex-wrap items-start gap-3">
                <FilterSelect
                  label="Category"
                  // Fixed width: native selects grow to their longest option, which
                  // would shift the layout when the categories arrive.
                  className="min-w-0 flex-1 sm:w-60 sm:flex-none"
                  value={query.categoryId ?? ''}
                  onChange={(e) => update({ categoryId: e.target.value })}
                  disabled={!categories.data}
                >
                  <option value="">All categories</option>
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.productCount})
                    </option>
                  ))}
                </FilterSelect>
                <FilterSelect
                  label="Sort by"
                  className="min-w-0 flex-1 sm:w-48 sm:flex-none"
                  value={query.sort ?? 'newest'}
                  onChange={(e) =>
                    update({ sort: e.target.value === 'newest' ? undefined : e.target.value })
                  }
                >
                  {PRODUCT_SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </FilterSelect>
                <PriceFilter
                  key={`price-${resetKey}-${query.minPrice}-${query.maxPrice}`}
                  min={query.minPrice ?? ''}
                  max={query.maxPrice ?? ''}
                  onApply={(minPrice, maxPrice) => update({ minPrice, maxPrice })}
                />
              </div>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => setSearchParams(new URLSearchParams(query.sort ? { sort: query.sort } : {}))}
                className="mt-3 text-sm font-medium text-forest-700 hover:text-forest-600"
              >
                Clear filters
              </button>
            )}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-10">
          {products.error && !products.loading ? (
            <ErrorState
              title="Couldn’t load equipment"
              message={products.error.message}
              onRetry={products.reload}
            />
          ) : !products.data ? (
            <ProductGridSkeleton />
          ) : products.data.items.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No equipment matches your filters' : 'No equipment yet'}
              description={
                hasFilters
                  ? 'Try a different search term, category or price range.'
                  : 'Equipment will appear here as soon as it is added to the catalogue.'
              }
            />
          ) : (
            <div className={products.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={products.loading}>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.data.items.map((product, index) => (
                  <li key={product.id} className="flex">
                    <ProductCard product={product} priority={index < 3} />
                  </li>
                ))}
              </ul>
              <div className="mt-10">
                <Pagination
                  meta={products.data.meta}
                  itemLabel="items"
                  onPageChange={(page) => {
                    update({ page })
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                />
              </div>
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

function ProductGridSkeleton() {
  return (
    <div role="status" aria-label="Loading equipment" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-navy-100 bg-white">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-5 w-28" />
          </div>
        </div>
      ))}
    </div>
  )
}
