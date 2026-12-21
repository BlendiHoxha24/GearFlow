import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { deleteProduct, listCategories, listProducts } from '../../catalog/catalog-api'
import { ProductImage } from '../../catalog/components/ProductImage'
import { SearchInput } from '../../catalog/components/SearchInput'
import { StatusBadge } from '../../catalog/components/StatusBadge'
import { parseProductQuery, updateQueryParams } from '../../catalog/query-params'
import { PRODUCT_SORTS, type Product } from '../../catalog/types'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { FilterSelect } from '../../components/ui/FormControls'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { useClampedPage } from '../../hooks/useClampedPage'
import { ApiError } from '../../lib/api'
import { formatDate, formatPrice } from '../../lib/format'
import { responsiveTable as rt } from '../../components/ui/responsive-table'

const PAGE_SIZE = 20

export function AdminProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = { ...parseProductQuery(searchParams, { allowStatus: true }), pageSize: PAGE_SIZE }
  const products = useApiQuery(JSON.stringify(query), (signal) => listProducts(query, signal))
  const categories = useApiQuery('admin-categories', (signal) => listCategories(signal))

  const [toDelete, setToDelete] = useState<Product>()
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string>()

  const update = (changes: Record<string, string | number | undefined>) =>
    setSearchParams(updateQueryParams(searchParams, changes), { preventScrollReset: !('page' in changes) })
  useClampedPage(products.data?.meta, (page) => update({ page }))

  const hasFilters = Boolean(query.q || query.categoryId || query.status)

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    setDeleteError(undefined)
    try {
      await deleteProduct(toDelete.id)
      setToDelete(undefined)
      products.reload()
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : 'Could not delete the product.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Products</h1>
          <p className="mt-1 text-sm text-navy-500">
            {products.data ? `${products.data.meta.total} in total` : 'Manage your rental catalogue'}
          </p>
        </div>
        <Link
          to="/admin/products/new"
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-500"
        >
          <span aria-hidden="true" className="text-base leading-none">+</span> New product
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row">
        <SearchInput
          value={query.q ?? ''}
          onSearch={(q) => update({ q })}
          placeholder="Search name, brand or model"
          label="Search products"
          className="md:flex-1"
        />
        <div className="flex flex-wrap gap-3">
          <FilterSelect label="Status" value={query.status ?? ''} onChange={(e) => update({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </FilterSelect>
          <FilterSelect
            label="Category"
            value={query.categoryId ?? ''}
            onChange={(e) => update({ categoryId: e.target.value })}
          >
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Sort by"
            value={query.sort ?? 'newest'}
            onChange={(e) => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })}
          >
            {PRODUCT_SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>

      <div className="mt-6">
        {products.error ? (
          <ErrorState message={products.error.message} onRetry={products.reload} />
        ) : !products.data ? (
          <TableSkeleton />
        ) : products.data.items.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'No products match these filters' : 'No products yet'}
            description={hasFilters ? 'Try different filters.' : 'Add your first product to start building the catalogue.'}
            action={
              !hasFilters && (
                <Link to="/admin/products/new" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                  Create a product
                </Link>
              )
            }
          />
        ) : (
          <div className={products.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={products.loading}>
            <div className={rt.wrap}>
              <table className={`${rt.table} md:min-w-[760px]`}>
                <thead className={rt.head}>
                  <tr>
                    <th scope="col" className="px-4 py-3">Product</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3 text-right">Daily rate</th>
                    <th scope="col" className="px-4 py-3 text-right">Units</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Updated</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className={rt.body}>
                  {products.data.items.map((product) => (
                    <tr key={product.id} className={rt.row}>
                      <td className={rt.cell}>
                        <div className="flex items-center gap-3">
                          <ProductImage
                            image={product.images[0]}
                            alt={product.name}
                            className="size-11 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              className="block truncate font-medium text-navy-900 hover:text-forest-700"
                            >
                              {product.name}
                            </Link>
                            <p className="truncate text-xs text-navy-500">
                              {[product.brand, product.model, product.sku].filter(Boolean).join(' · ') || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={`${rt.cell} text-navy-600`}>{product.category.name}</td>
                      <td className={`${rt.inline} text-right font-medium text-navy-900 tabular-nums`}>
                        {formatPrice(product.dailyRate, product.currency)}
                        <span className="font-normal text-navy-500 md:hidden"> / day</span>
                      </td>
                      <td className={`${rt.inline} text-right text-navy-600 tabular-nums`}>
                        {product.quantity}
                        <span className="md:hidden"> {product.quantity === 1 ? 'unit' : 'units'}</span>
                      </td>
                      <td className={rt.inline}><StatusBadge status={product.status} /></td>
                      <td className={`${rt.inline} text-navy-500`}>
                        <span className="md:hidden">Updated </span>
                        {formatDate(product.updatedAt)}
                      </td>
                      <td className={`${rt.inline} max-md:ml-auto`}>
                        <div className="flex justify-end gap-1">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:bg-navy-900/5"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(undefined)
                              setToDelete(product)
                            }}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6">
              <Pagination meta={products.data.meta} itemLabel="products" onPageChange={(page) => update({ page })} />
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete product?"
        description={
          <>
            <strong className="font-semibold text-navy-900">{toDelete?.name}</strong> and its photos
            will be permanently deleted. Products with bookings can’t be deleted; set them to
            Inactive instead.
          </>
        }
        confirmLabel="Delete product"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onClose={() => setToDelete(undefined)}
      />
    </div>
  )
}

function TableSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="space-y-2 rounded-2xl border border-navy-100 bg-white p-4">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-11" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  )
}
