import type { PaginationMeta } from '../../catalog/types'
import { pageWindow } from '../../lib/pagination'

const pageButton =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm sm:px-3 font-medium transition focus-visible:outline-2 focus-visible:outline-forest-500 disabled:cursor-not-allowed disabled:opacity-40'

export function Pagination({
  meta,
  onPageChange,
  itemLabel = 'items',
}: {
  meta: PaginationMeta
  onPageChange: (page: number) => void
  itemLabel?: string
}) {
  if (meta.total === 0) return null
  const from = (meta.page - 1) * meta.pageSize + 1
  const to = Math.min(meta.page * meta.pageSize, meta.total)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-4 sm:flex-row"
    >
      <p className="text-sm text-navy-500">
        Showing <span className="font-medium text-navy-800">{from}</span>–
        <span className="font-medium text-navy-800">{to}</span> of{' '}
        <span className="font-medium text-navy-800">{meta.total}</span> {itemLabel}
      </p>
      {meta.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1">
          <button
            type="button"
            className={`${pageButton} text-navy-600 hover:bg-navy-900/5`}
            onClick={() => onPageChange(meta.page - 1)}
            disabled={meta.page <= 1}
          >
            Previous
          </button>
          {pageWindow(meta.page, meta.totalPages).map((page, i) =>
            page === null ? (
              <span key={`gap-${i}`} className="px-1 text-navy-300" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-current={page === meta.page ? 'page' : undefined}
                aria-label={`Page ${page}`}
                className={`${pageButton} ${
                  page === meta.page
                    ? 'bg-navy-900 text-sand-50'
                    : 'text-navy-600 hover:bg-navy-900/5'
                }`}
              >
                {page}
              </button>
            ),
          )}
          <button
            type="button"
            className={`${pageButton} text-navy-600 hover:bg-navy-900/5`}
            onClick={() => onPageChange(meta.page + 1)}
            disabled={meta.page >= meta.totalPages}
          >
            Next
          </button>
        </div>
      )}
    </nav>
  )
}
