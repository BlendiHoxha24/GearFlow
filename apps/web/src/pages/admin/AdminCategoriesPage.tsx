import { useState } from 'react'
import { Link } from 'react-router'
import { CategoryFormDialog } from '../../admin/components/CategoryFormDialog'
import { deleteCategory, listCategories } from '../../catalog/catalog-api'
import type { Category } from '../../catalog/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { pluralize } from '../../lib/format'

export function AdminCategoriesPage() {
  const categories = useApiQuery('admin-categories', (signal) => listCategories(signal))
  const [editing, setEditing] = useState<{ category?: Category } | null>(null)
  const [notice, setNotice] = useState<string>()

  const [toDelete, setToDelete] = useState<Category>()
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string>()

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    setDeleteError(undefined)
    try {
      await deleteCategory(toDelete.id)
      setNotice(`“${toDelete.name}” was deleted.`)
      setToDelete(undefined)
      categories.reload()
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : 'Could not delete the category.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Categories</h1>
          <p className="mt-1 text-sm text-navy-500">Group products so customers can find them quickly.</p>
        </div>
        <Button onClick={() => setEditing({})} className="py-2.5">
          <span aria-hidden="true" className="text-base leading-none">+</span> New category
        </Button>
      </div>

      {notice && (
        <div className="mt-6">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}

      <div className="mt-6">
        {categories.error ? (
          <ErrorState message={categories.error.message} onRetry={categories.reload} />
        ) : !categories.data ? (
          <div role="status" aria-label="Loading categories" className="space-y-2 rounded-2xl border border-navy-100 bg-white p-4">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : categories.data.length === 0 ? (
          <EmptyState
            title="No categories yet"
            description="Create categories such as Cameras, Lighting or Power tools before adding products."
            action={<Button onClick={() => setEditing({})}>Create a category</Button>}
          />
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-navy-100 bg-sand-50 text-xs font-medium tracking-wide text-navy-500 uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Name</th>
                  <th scope="col" className="px-4 py-3">Slug</th>
                  <th scope="col" className="px-4 py-3 text-right">Products</th>
                  <th scope="col" className="px-4 py-3 text-right">Order</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-50">
                {categories.data.map((category) => (
                  <tr key={category.id} className="transition hover:bg-sand-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-navy-900">{category.name}</p>
                      {category.description && (
                        <p className="max-w-md truncate text-xs text-navy-500">{category.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-navy-500">{category.slug}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <Link
                        to={`/admin/products?categoryId=${category.id}`}
                        className="text-navy-700 hover:text-forest-700"
                      >
                        {category.productCount}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right text-navy-500 tabular-nums">{category.sortOrder}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditing({ category })}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:bg-navy-900/5"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(undefined)
                            setToDelete(category)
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
        )}
      </div>

      <CategoryFormDialog
        open={editing !== null}
        category={editing?.category}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setNotice(editing?.category ? `“${saved.name}” was updated.` : `“${saved.name}” was created.`)
          setEditing(null)
          categories.reload()
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete category?"
        description={
          toDelete && toDelete.productCount > 0 ? (
            <>
              <strong className="font-semibold text-navy-900">{toDelete.name}</strong> contains{' '}
              {pluralize(toDelete.productCount, 'product')}. Move or delete them first.
            </>
          ) : (
            <>
              <strong className="font-semibold text-navy-900">{toDelete?.name}</strong> will be
              permanently deleted.
            </>
          )
        }
        confirmLabel="Delete category"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onClose={() => setToDelete(undefined)}
      />
    </div>
  )
}
