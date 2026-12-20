import type { ReactNode } from 'react'
import { Skeleton } from '../../components/ui/States'
import { formatCount, formatPrice } from '../../lib/format'
import type { DashboardSummary } from '../types'

function Tile({ label, value, detail, hero = false }: { label: string; value: ReactNode; detail: ReactNode; hero?: boolean }) {
  return (
    <div
      className={`h-full rounded-2xl border p-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] sm:p-6 ${
        hero ? 'border-navy-800 bg-navy-900 text-sand-50' : 'border-navy-100 bg-white'
      }`}
    >
      <p className={`text-sm font-medium ${hero ? 'text-navy-200' : 'text-navy-500'}`}>{label}</p>
      <p
        className={`mt-2 font-semibold tracking-tight ${
          hero ? 'text-4xl break-words sm:text-5xl' : 'text-3xl text-navy-900'
        }`}
      >
        {value}
      </p>
      <p className={`mt-2 text-sm ${hero ? 'text-navy-200' : 'text-navy-500'}`}>{detail}</p>
    </div>
  )
}

/** KPI row. Revenue is the dashboard's single hero figure. */
export function StatTiles({ summary }: { summary: DashboardSummary }) {
  const { revenue, bookings, customers, products, currency } = summary
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <div className="sm:col-span-2">
        <Tile
          hero
          label="Revenue"
          value={formatPrice(revenue.total, currency)}
          detail={
            revenue.payments > 0
              ? `${formatCount(revenue.payments)} completed ${revenue.payments === 1 ? 'payment' : 'payments'} · avg ${formatPrice(revenue.averagePayment, currency)}`
              : 'No completed payments in this period'
          }
        />
      </div>
      <Tile
        label="Bookings"
        value={formatCount(bookings.total)}
        detail={`${formatCount(bookings.byStatus.PENDING)} pending · ${formatCount(bookings.byStatus.CANCELLED)} cancelled`}
      />
      <Tile
        label="Customers"
        value={formatCount(customers.total)}
        detail={`${customers.newInRange > 0 ? '+' : ''}${formatCount(customers.newInRange)} new in this period`}
      />
      <Tile
        label="Products"
        value={formatCount(products.total)}
        detail={`${formatCount(products.active)} active · ${formatCount(products.total - products.active)} inactive`}
      />
    </div>
  )
}

export function StatTilesSkeleton() {
  return (
    <div role="status" aria-label="Loading summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={`rounded-2xl border border-navy-100 bg-white p-6 ${i === 0 ? 'sm:col-span-2' : ''}`}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-9 w-32" />
          <Skeleton className="mt-4 h-4 w-40" />
        </div>
      ))}
    </div>
  )
}
