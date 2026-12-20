import { Link, useSearchParams } from 'react-router'
import { updateQueryParams } from '../../catalog/query-params'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { formatDateTime } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { PaymentStatusBadge, TestPaymentBadge } from '../../payments/components/PaymentStatusBadge'
import { listPayments } from '../../payments/payments-api'

const PAGE_SIZE = 10

export function PaymentHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const pageParam = Number(searchParams.get('page'))
  const query = { page: Number.isInteger(pageParam) && pageParam > 1 ? pageParam : 1, pageSize: PAGE_SIZE }
  const payments = useApiQuery(JSON.stringify(query), (signal) => listPayments(query, signal))

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-4xl px-6 py-12">
          <Link to="/account" className="text-sm text-navy-500 hover:text-navy-900">
            ← Account
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900">Payment history</h1>

          <div className="mt-8">
            {payments.error ? (
              <ErrorState message={payments.error.message} onRetry={payments.reload} />
            ) : !payments.data ? (
              <div role="status" aria-label="Loading payments" className="space-y-3">
                {Array.from({ length: 3 }, (_, i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : payments.data.items.length === 0 ? (
              <EmptyState
                title="No payments yet"
                description="Payments you make for bookings will appear here."
                action={
                  <Link to="/bookings" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                    View my bookings
                  </Link>
                }
              />
            ) : (
              <div className={payments.loading ? 'opacity-60 transition-opacity' : ''} aria-busy={payments.loading}>
                <ul className="space-y-3">
                  {payments.data.items.map((payment) => (
                    <li key={payment.id}>
                      <Link
                        to={`/payments/${payment.id}`}
                        className="flex flex-col gap-3 rounded-2xl border border-navy-100 bg-white p-5 shadow-[0_1px_2px_rgba(11,26,44,0.04)] transition hover:border-navy-200 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-navy-900">{payment.booking.product.name}</p>
                          <p className="text-sm text-navy-500">
                            {payment.booking.reference} · {formatDateTime(payment.paidAt ?? payment.createdAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                          <span className="font-semibold text-navy-900 tabular-nums">
                            {formatPrice(payment.amount, payment.currency)}
                          </span>
                          {payment.provider === 'DEMO' && <TestPaymentBadge />}
                          <PaymentStatusBadge status={payment.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  <Pagination
                    meta={payments.data.meta}
                    itemLabel="payments"
                    onPageChange={(page) => setSearchParams(updateQueryParams(searchParams, { page }))}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
