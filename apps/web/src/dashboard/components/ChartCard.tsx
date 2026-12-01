import { useState, type ReactNode } from 'react'

interface ChartCardProps {
  title: string
  subtitle?: ReactNode
  /** Accessible data table for the chart; reachable without hovering. */
  table?: ReactNode
  action?: ReactNode
  /** Dims the content while new data loads (keeps the previous frame). */
  refreshing?: boolean
  children: ReactNode
  className?: string
}

export function ChartCard({ title, subtitle, table, action, refreshing, children, className = '' }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false)

  return (
    <section
      className={`flex min-w-0 flex-col rounded-2xl border border-navy-100 bg-white p-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] sm:p-6 ${className}`}
      aria-busy={refreshing || undefined}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-navy-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {action}
          {table && (
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              aria-expanded={showTable}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-navy-500 transition hover:bg-navy-900/5 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-forest-500"
            >
              {showTable ? 'Show chart' : 'Show table'}
            </button>
          )}
        </div>
      </header>
      <div className={`mt-5 flex-1 transition-opacity ${refreshing ? 'opacity-50' : ''}`}>
        {showTable && table ? table : children}
      </div>
    </section>
  )
}

/** Compact, consistent data table used for each chart's table view. */
export function DataTable({ head, rows }: { head: string[]; rows: Array<Array<ReactNode>> }) {
  return (
    <div className="max-h-80 overflow-auto rounded-xl border border-navy-100">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-sand-50 text-xs font-medium text-navy-500">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-3 py-2 ${i > 0 ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-50">
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i} className={`px-3 py-2 text-navy-800 ${i > 0 ? 'text-right tabular-nums' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
