import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Booking } from '../../bookings/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import { completeTestPayment, getPaymentsConfig } from '../payments-api'
import { TEST_PAYMENT_LABEL } from './PaymentStatusBadge'

/**
 * Development-only simulated payment. Rendered only when the API reports that
 * test payments are enabled (never in production). The API decides the amount
 * and applies the normal booking rules; PayPal is not contacted.
 */
export function TestPaymentOption({ booking, onPaymentChange }: { booking: Booking; onPaymentChange: () => void }) {
  const config = useApiQuery('payments-config', (signal) => getPaymentsConfig(signal))
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  if (!config.data?.demoPayments) return null

  const pay = async () => {
    setSubmitting(true)
    setError(undefined)
    try {
      const payment = await completeTestPayment(booking.id)
      onPaymentChange()
      navigate(`/payments/${payment.id}/success`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The test payment could not be recorded. Please try again.')
      onPaymentChange()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-4">
      <p className="text-xs font-bold tracking-wide text-amber-900 uppercase">{TEST_PAYMENT_LABEL}</p>
      <p className="text-sm text-amber-900">
        Development mode only. Simulates a successful payment of{' '}
        <strong className="font-semibold">{formatPrice(booking.totalAmount, booking.currency)}</strong> without
        PayPal. Nothing is charged, and it is not counted as revenue.
      </p>
      {error && <Alert>{error}</Alert>}
      <Button
        variant="secondary"
        onClick={pay}
        loading={submitting}
        loadingText="Recording test payment…"
        className="w-full"
      >
        Complete test payment (no real money)
      </Button>
    </div>
  )
}
