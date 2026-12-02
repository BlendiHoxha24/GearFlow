import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Booking } from '../../bookings/types'
import { Alert } from '../../components/ui/Alert'
import { Skeleton } from '../../components/ui/States'
import { Spinner } from '../../components/ui/Spinner'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import { cancelPayPalOrder, capturePayPalOrder, createPayPalOrder, getPaymentsConfig } from '../payments-api'

type Notice = { tone: 'error' | 'success'; message: string }

/**
 * PayPal Smart Buttons (official PayPal JS SDK). The order is created and
 * captured by the GearFlow API; the browser never decides the amount.
 */
export function PayPalCheckout({ booking, onPaymentChange }: { booking: Booking; onPaymentChange: () => void }) {
  const config = useApiQuery('payments-config', (signal) => getPaymentsConfig(signal))

  if (config.error) {
    return <Alert>Online payment can’t be loaded right now. Please try again later.</Alert>
  }
  if (!config.data) return <Skeleton className="h-12 rounded-xl" />
  if (!config.data.enabled || !config.data.clientId) {
    // Development without PayPal credentials: the test payment option is shown instead.
    if (config.data.demoPayments) return null
    return (
      <p className="rounded-xl bg-sand-100 px-4 py-3 text-sm text-navy-600">
        Online payment is not available at the moment. The rental team can help you pay another way.
      </p>
    )
  }

  return (
    <PayPalScriptProvider
      options={{
        clientId: config.data.clientId,
        currency: config.data.currency,
        intent: 'capture',
        components: 'buttons',
      }}
    >
      <CheckoutButtons booking={booking} onPaymentChange={onPaymentChange} />
    </PayPalScriptProvider>
  )
}

function CheckoutButtons({ booking, onPaymentChange }: { booking: Booking; onPaymentChange: () => void }) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer()
  const navigate = useNavigate()
  const [notice, setNotice] = useState<Notice>()
  const [processing, setProcessing] = useState(false)

  const describe = (error: unknown) =>
    error instanceof ApiError ? error.message : 'Something went wrong with PayPal. Please try again.'

  if (isRejected) {
    return <Alert>The PayPal checkout could not be loaded. Check your connection and reload the page.</Alert>
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-navy-600">
        Pay the rental total of{' '}
        <strong className="font-semibold text-navy-900">{formatPrice(booking.totalAmount, booking.currency)}</strong>{' '}
        securely with PayPal.
      </p>

      {notice && <Alert tone={notice.tone}>{notice.message}</Alert>}

      {isPending && <Skeleton className="h-12 rounded-xl" />}
      <div className={processing ? 'pointer-events-none opacity-50' : ''}>
        <PayPalButtons
          style={{ layout: 'vertical', shape: 'rect', label: 'pay', height: 45 }}
          forceReRender={[booking.id, booking.totalAmount]}
          disabled={processing}
          createOrder={async () => {
            setNotice(undefined)
            try {
              const { orderId } = await createPayPalOrder(booking.id)
              return orderId
            } catch (error) {
              setNotice({ tone: 'error', message: describe(error) })
              onPaymentChange()
              throw error
            }
          }}
          onApprove={async (data, actions) => {
            setProcessing(true)
            try {
              const payment = await capturePayPalOrder(data.orderID)
              onPaymentChange()
              if (payment.status === 'COMPLETED') {
                navigate(`/payments/${payment.id}/success`)
              } else if (payment.status === 'PENDING') {
                setNotice({
                  tone: 'success',
                  message: 'PayPal is still processing your payment. We’ll update the booking once it completes.',
                })
              } else {
                setNotice({
                  tone: 'error',
                  message: payment.failureReason ?? 'The payment could not be completed. No money was taken.',
                })
              }
            } catch (error) {
              // A declined card or bank: let the customer choose another funding source.
              if (error instanceof ApiError && error.code === 'INSTRUMENT_DECLINED') {
                setNotice({ tone: 'error', message: error.message })
                return actions.restart()
              }
              setNotice({ tone: 'error', message: describe(error) })
              onPaymentChange()
            } finally {
              setProcessing(false)
            }
          }}
          onCancel={async (data) => {
            setNotice({ tone: 'error', message: 'Payment cancelled. You have not been charged.' })
            if (typeof data.orderID === 'string') {
              await cancelPayPalOrder(data.orderID).catch(() => undefined)
            }
            onPaymentChange()
          }}
          onError={() => {
            setNotice({
              tone: 'error',
              message: 'PayPal could not process the payment. No money was taken. Please try again.',
            })
          }}
        />
      </div>
      {processing && (
        <p className="flex items-center gap-2 text-sm text-navy-600" role="status">
          <Spinner /> Confirming your payment with PayPal…
        </p>
      )}
      <p className="text-xs text-navy-400">
        Sandbox mode: use a PayPal Sandbox test account. No real money is charged.
      </p>
    </div>
  )
}
