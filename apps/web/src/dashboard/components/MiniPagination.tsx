import type { PaginationMeta } from '../../catalog/types'

/** Compact previous/next pager for dashboard cards. */
export function MiniPagination({ meta, onPageChange, label }: { meta: PaginationMeta; onPageChange: (page: number) => void; label: string }) {
  if (meta.totalPages <= 1) return null
  const button =
    'rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-700 transition hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <nav aria-label={`${label} pages`} className="mt-5 flex items-center justify-between gap-3 border-t border-navy-50 pt-4">
      <p className="text-xs text-navy-500">
        Page {meta.page} of {meta.totalPages} · {meta.total} {label}
      </p>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => onPageChange(meta.page - 1)} disabled={meta.page <= 1}>
          Previous
        </button>
        <button
          type="button"
          className={button}
          onClick={() => onPageChange(meta.page + 1)}
          disabled={meta.page >= meta.totalPages}
        >
          Next
        </button>
      </div>
    </nav>
  )
}
