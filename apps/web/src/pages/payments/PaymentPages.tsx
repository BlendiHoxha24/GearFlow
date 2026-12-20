import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { PaymentReceipt } from '../../payments/components/PaymentReceipt'
import { getPayment } from '../../payments/payments-api'
import type { Payment } from '../../payments/types'

function PaymentLoader({ pageTitle, children }: { pageTitle?: boolean; children: (payment: Payment) => ReactNode }) {
  const { id = '' } = useParams()
  const payment = useApiQuery(`payment:${id}`, (signal) => getPayment(id, signal))

  if (payment.error) {
    return payment.error.status === 404 ? (
      <EmptyState
        pageTitle={pageTitle}
        title="Payment not found"
        description="It doesn’t exist or you don’t have access to it."
        action={<Link to="/account/payments" className="text-sm font-semibold text-forest-700">Payment history</Link>}
      />
    ) : (
      <ErrorState pageTitle={pageTitle} title="Couldn’t load this payment" message={payment.error.message} onRetry={payment.reload} />
    )
  }
  if (!payment.data) {
    return (
      <div role="status" aria-label="Loading payment">
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    )
  }
  return <>{children(payment.data)}</>
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-2xl px-6 py-14">{children}</div>
      </main>
      <SiteFooter />
    </div>
  )
}

/** Shown after a successful PayPal capture or test payment. Status comes from the API, not the URL. */
export function PaymentSuccessPage() {
  return (
    <Shell>
      <PaymentLoader pageTitle>
        {(payment) => (
          <div>
            <div className="text-center">
              {payment.status === 'COMPLETED' ? (
                <>
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
                    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <h1 className="mt-6 text-3xl font-semibold tracking-tight text-navy-900">
                    {payment.provider === 'DEMO' ? 'Test payment successful' : 'Payment successful'}
                  </h1>
                  <p className="mx-auto mt-3 max-w-md text-navy-500">
                    {payment.provider === 'DEMO'
                      ? `Your booking ${payment.booking.reference} is confirmed. This was a test payment: no real money was charged.`
                      : `Your booking ${payment.booking.reference} is paid and confirmed.`}
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Payment not completed</h1>
                  <p className="mx-auto mt-3 max-w-md text-navy-500">
                    We couldn’t confirm this payment. Check the details below or try again from your booking.
                  </p>
                </>
              )}
            </div>
            <div className="mt-10">
              <PaymentReceipt payment={payment} />
            </div>
            <div className="mt-8 text-center">
              <Link to="/bookings" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                Go to my bookings
              </Link>
            </div>
          </div>
        )}
      </PaymentLoader>
    </Shell>
  )
}

export function PaymentDetailsPage() {
  return (
    <Shell>
      <Link to="/account/payments" className="text-sm text-navy-500 hover:text-navy-900">
        ← Payment history
      </Link>
      <h1 className="mt-3 mb-8 text-2xl font-semibold tracking-tight text-navy-900">Payment</h1>
      <PaymentLoader>{(payment) => <PaymentReceipt payment={payment} />}</PaymentLoader>
    </Shell>
  )
}
