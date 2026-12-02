import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { BookingsStatusChart, BookingsStatusTable } from '../../dashboard/components/BookingsStatusChart'
import { ChartCard } from '../../dashboard/components/ChartCard'
import { DateRangeFilter } from '../../dashboard/components/DateRangeFilter'
import { MiniPagination } from '../../dashboard/components/MiniPagination'
import { RecentBookingsTable } from '../../dashboard/components/RecentBookingsTable'
import { RevenueChart, RevenueTable } from '../../dashboard/components/RevenueChart'
import { StatTiles, StatTilesSkeleton } from '../../dashboard/components/StatTiles'
import { TopProductsList } from '../../dashboard/components/TopProductsList'
import {
  getDashboardBookings,
  getDashboardRevenue,
  getDashboardSummary,
  getDashboardTopProducts,
} from '../../dashboard/dashboard-api'
import { rangeFromParams, rangeToParams } from '../../dashboard/range'
import { useApiQuery } from '../../hooks/useApiQuery'
import { formatCount, formatPrice } from '../../lib/format'
import { TEST_PAYMENT_LABEL } from '../../payments/components/PaymentStatusBadge'

const RECENT_PAGE_SIZE = 8
const TOP_PAGE_SIZE = 6

function pageParam(params: URLSearchParams, key: string): number {
  const value = Number(params.get(key))
  return Number.isInteger(value) && value > 1 ? value : 1
}

export function DashboardPage() {
  const auth = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const range = rangeFromParams(searchParams)
  const rangeKey = `${range.from}:${range.to}`
  const params = { from: range.from, to: range.to }
  const recentPage = pageParam(searchParams, 'recentPage')
  const topPage = pageParam(searchParams, 'topPage')

  const summary = useApiQuery(`summary:${rangeKey}`, (s) => getDashboardSummary(params, s))
  const revenue = useApiQuery(`revenue:${rangeKey}`, (s) => getDashboardRevenue(params, s))
  const bookings = useApiQuery(`bookings:${rangeKey}:${recentPage}`, (s) =>
    getDashboardBookings({ ...params, page: recentPage, pageSize: RECENT_PAGE_SIZE }, s),
  )
  const top = useApiQuery(`top:${rangeKey}:${topPage}`, (s) =>
    getDashboardTopProducts({ ...params, page: topPage, pageSize: TOP_PAGE_SIZE }, s),
  )

  const setPage = (key: string, page: number) => {
    const next = new URLSearchParams(searchParams)
    if (page > 1) next.set(key, String(page))
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const firstName = auth.status === 'authenticated' ? auth.user.firstName : ''

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">Dashboard</h1>
        <p className="mt-1 text-sm text-navy-500">
          {firstName ? `Welcome back, ${firstName}. ` : ''}Live figures from your bookings and payments.
        </p>
      </div>

      <DateRangeFilter
        key={rangeKey}
        value={range}
        timeZone={summary.data?.range.timeZone}
        onChange={(next) => setSearchParams(rangeToParams(next))}
      />

      {/* KPI row */}
      {summary.error ? (
        <ErrorState title="Couldn’t load the summary" message={summary.error.message} onRetry={summary.reload} />
      ) : !summary.data ? (
        <StatTilesSkeleton />
      ) : (
        <div className={summary.loading ? 'opacity-50 transition-opacity' : ''} aria-busy={summary.loading}>
          <StatTiles summary={summary.data} />
          {summary.data.testPayments.payments > 0 && (
            <p role="note" className="mt-3 rounded-xl border border-dashed border-amber-400 bg-amber-50 px-4 py-2 text-sm text-amber-900">
              <strong className="font-bold">{TEST_PAYMENT_LABEL}:</strong>{' '}
              {summary.data.testPayments.payments}{' '}
              {summary.data.testPayments.payments === 1 ? 'test payment' : 'test payments'} (
              {formatPrice(summary.data.testPayments.total, summary.data.currency)}) in this period{' '}
              {summary.data.testPayments.payments === 1 ? 'is' : 'are'} excluded from revenue.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Revenue */}
        <ChartCard
          className="xl:col-span-2"
          title="Revenue by month"
          subtitle={
            revenue.data
              ? `${formatPrice(revenue.data.total, revenue.data.currency)} from completed payments`
              : 'Completed payments only'
          }
          refreshing={revenue.loading && Boolean(revenue.data)}
          table={revenue.data && Number(revenue.data.total) > 0 ? <RevenueTable data={revenue.data} /> : undefined}
        >
          {revenue.error ? (
            <ErrorState message={revenue.error.message} onRetry={revenue.reload} />
          ) : !revenue.data ? (
            <Skeleton className="h-72 w-full rounded-xl" />
          ) : Number(revenue.data.total) === 0 ? (
            <EmptyState
              title="No revenue in this period"
              description="Revenue appears here once customers complete PayPal payments."
            />
          ) : (
            <RevenueChart data={revenue.data} />
          )}
        </ChartCard>

        {/* Bookings by status */}
        <ChartCard
          title="Bookings by status"
          subtitle={bookings.data ? `${formatCount(bookings.data.total)} created in this period` : 'Created in this period'}
          refreshing={bookings.loading && Boolean(bookings.data)}
          table={bookings.data && bookings.data.total > 0 ? <BookingsStatusTable data={bookings.data} /> : undefined}
        >
          {bookings.error ? (
            <ErrorState message={bookings.error.message} onRetry={bookings.reload} />
          ) : !bookings.data ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : bookings.data.total === 0 ? (
            <EmptyState title="No bookings in this period" description="Try a longer date range." />
          ) : (
            <BookingsStatusChart data={bookings.data} />
          )}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent bookings */}
        <ChartCard
          className="xl:col-span-2"
          title="Recent bookings"
          subtitle="Newest first"
          refreshing={bookings.loading && Boolean(bookings.data)}
          action={
            <Link to="/admin/bookings" className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-forest-700 hover:bg-forest-50">
              View all
            </Link>
          }
        >
          {bookings.error ? (
            <ErrorState message={bookings.error.message} onRetry={bookings.reload} />
          ) : !bookings.data ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : bookings.data.recent.items.length === 0 ? (
            <EmptyState title="No bookings yet" description="New bookings in this period will be listed here." />
          ) : (
            <>
              <RecentBookingsTable items={bookings.data.recent.items} />
              <MiniPagination meta={bookings.data.recent.meta} label="bookings" onPageChange={(p) => setPage('recentPage', p)} />
            </>
          )}
        </ChartCard>

        {/* Top products */}
        <ChartCard
          title="Most rented equipment"
          subtitle="By bookings in this period (cancelled excluded)"
          refreshing={top.loading && Boolean(top.data)}
        >
          {top.error ? (
            <ErrorState message={top.error.message} onRetry={top.reload} />
          ) : !top.data ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : top.data.items.length === 0 ? (
            <EmptyState title="No rentals in this period" description="Products appear here once they are booked." />
          ) : (
            <>
              <TopProductsList items={top.data.items} currency={top.data.currency} />
              <MiniPagination meta={top.data.meta} label="products" onPageChange={(p) => setPage('topPage', p)} />
            </>
          )}
        </ChartCard>
      </div>
    </div>
  )
}
