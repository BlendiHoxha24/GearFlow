import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import type { Product } from '../../catalog/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError, toQueryString } from '../../lib/api'
import { focusFirstInvalid } from '../../lib/focus'
import { formatPrice } from '../../lib/format'
import { checkAvailability, createBooking } from '../bookings-api'
import {
  addDays,
  estimateBooking,
  localToday,
  MAX_ADVANCE_DAYS,
  validatePeriod,
} from '../estimate'

type Field = 'startDate' | 'endDate' | 'quantity' | 'notes'

const inputClass =
  'block w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-900 shadow-[0_1px_2px_rgba(11,26,44,0.04)] outline-none transition hover:border-navy-300 focus:border-forest-500 focus:ring-4 focus:ring-forest-100 aria-[invalid=true]:border-red-400'

interface BookingFormProps {
  product: Product
  /** Called with the chosen dates, or null while they are missing or invalid. */
  onPeriodChange?: (period: { startDate: string; endDate: string } | null) => void
}

export function BookingForm({ product, onPeriodChange }: BookingFormProps) {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const today = localToday()

  // Filled in when a visitor returns from signing in with dates already chosen.
  const [params] = useSearchParams()
  const [startDate, setStartDate] = useState(params.get('start') ?? '')
  const [endDate, setEndDate] = useState(params.get('end') ?? '')
  const [quantity, setQuantity] = useState(() => {
    const wanted = Number(params.get('quantity'))
    return Number.isInteger(wanted) && wanted >= 1 && wanted <= Math.min(product.quantity, 100) ? wanted : 1
  })
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [touched, setTouched] = useState(false)

  const periodErrors = validatePeriod(startDate, endDate, today)
  const periodValid = !periodErrors.startDate && !periodErrors.endDate
  const maxQuantity = Math.min(product.quantity, 100)

  useEffect(() => {
    onPeriodChange?.(periodValid ? { startDate, endDate } : null)
  }, [onPeriodChange, periodValid, startDate, endDate])

  // Live availability from the API for the chosen dates.
  const availabilityKey = periodValid ? `${product.id}:${startDate}:${endDate}` : 'none'
  const availability = useApiQuery(availabilityKey, (signal) =>
    periodValid
      ? checkAvailability({ productId: product.id, startDate, endDate }, signal)
      : Promise.resolve(null),
  )
  const available = periodValid && !availability.loading ? availability.data?.available : undefined
  const quantityError =
    serverErrors.quantity ??
    (available !== undefined && quantity > available
      ? available === 0
        ? 'Fully booked for these dates'
        : `Only ${available} ${available === 1 ? 'unit is' : 'units are'} available for these dates`
      : undefined)

  const estimate = periodValid
    ? estimateBooking({
        dailyRate: product.dailyRate,
        depositAmount: product.depositAmount,
        quantity,
        startDate,
        endDate,
      })
    : undefined

  const showErrors = (field: 'startDate' | 'endDate') =>
    serverErrors[field] ?? (touched || (field === 'startDate' ? startDate : endDate) ? periodErrors[field] : undefined)

  const clearServerError = (field: Field) =>
    setServerErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTouched(true)
    setFormError(undefined)
    if (submitting) return
    if (!periodValid || quantityError) {
      focusFirstInvalid(event.currentTarget)
      return
    }

    setSubmitting(true)
    try {
      const booking = await createBooking({
        productId: product.id,
        startDate,
        endDate,
        quantity,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })
      navigate(`/bookings/${booking.id}/confirmed`)
    } catch (error) {
      setSubmitting(false)
      if (!(error instanceof ApiError)) {
        setFormError('Something went wrong. Please try again.')
        return
      }
      const fieldErrors: Partial<Record<Field, string>> = {}
      for (const key of ['startDate', 'endDate', 'quantity', 'notes'] as const) {
        if (error.fieldErrors[key]) fieldErrors[key] = error.fieldErrors[key][0]
      }
      setServerErrors(fieldErrors)
      if (error.status === 409) availability.reload()
      if (Object.keys(fieldErrors).length === 0 || error.fieldErrors.productId) {
        setFormError(error.fieldErrors.productId?.[0] ?? error.message)
      }
    }
  }

  if (product.status !== 'ACTIVE') {
    return (
      <p className="rounded-xl bg-sand-100 px-4 py-3 text-sm text-navy-600">
        This product is inactive and cannot be booked.
      </p>
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4" aria-label="Book this equipment">
      {formError && <Alert>{formError}</Alert>}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="booking-start" className="text-sm font-medium text-navy-800">
            Start date
          </label>
          <input
            id="booking-start"
            type="date"
            className={`${inputClass} mt-1.5`}
            min={today}
            max={addDays(today, MAX_ADVANCE_DAYS)}
            value={startDate}
            aria-invalid={showErrors('startDate') ? true : undefined}
            aria-describedby={showErrors('startDate') ? 'booking-dates-error' : undefined}
            onChange={(e) => {
              setStartDate(e.target.value)
              if (!endDate || endDate < e.target.value) setEndDate(e.target.value)
              clearServerError('startDate')
            }}
          />
        </div>
        <div>
          <label htmlFor="booking-end" className="text-sm font-medium text-navy-800">
            End date
          </label>
          <input
            id="booking-end"
            type="date"
            className={`${inputClass} mt-1.5`}
            min={startDate || today}
            value={endDate}
            aria-invalid={showErrors('endDate') ? true : undefined}
            aria-describedby={showErrors('endDate') ? 'booking-dates-error' : undefined}
            onChange={(e) => {
              setEndDate(e.target.value)
              clearServerError('endDate')
            }}
          />
        </div>
      </div>
      {(showErrors('startDate') || showErrors('endDate')) && (
        <p id="booking-dates-error" role="alert" className="-mt-2 text-xs font-medium text-red-600">
          {showErrors('startDate') ?? showErrors('endDate')}
        </p>
      )}

      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="booking-quantity" className="text-sm font-medium text-navy-800">
            Quantity
          </label>
          <span className="flex items-center gap-1.5 text-xs text-navy-500" aria-live="polite">
            {periodValid && availability.loading && <Spinner className="size-3" />}
            {available !== undefined
              ? available === 0
                ? 'Fully booked for these dates'
                : `${available} of ${product.quantity} available for these dates`
              : `${product.quantity} ${product.quantity === 1 ? 'unit' : 'units'} in stock`}
          </span>
        </div>
        <select
          id="booking-quantity"
          className={`${inputClass} mt-1.5`}
          value={quantity}
          aria-invalid={quantityError ? true : undefined}
          aria-describedby={quantityError ? 'booking-quantity-error' : undefined}
          onChange={(e) => {
            setQuantity(Number(e.target.value))
            clearServerError('quantity')
          }}
        >
          {Array.from({ length: maxQuantity }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        {quantityError && (
          <p id="booking-quantity-error" role="alert" className="mt-1.5 text-xs font-medium text-red-600">
            {quantityError}
          </p>
        )}
      </div>

      {showNotes ? (
        <div>
          <label htmlFor="booking-notes" className="text-sm font-medium text-navy-800">
            Notes <span className="font-normal text-navy-400">(optional)</span>
          </label>
          <textarea
            id="booking-notes"
            rows={3}
            maxLength={1000}
            className={`${inputClass} mt-1.5 resize-y`}
            placeholder="Pick-up time, project details…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          {serverErrors.notes && <p className="mt-1.5 text-xs font-medium text-red-600">{serverErrors.notes}</p>}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowNotes(true)}
          className="text-sm font-medium text-forest-700 hover:text-forest-600"
        >
          + Add a note
        </button>
      )}

      {/* Live estimate */}
      <div className="rounded-xl bg-sand-100 p-4 text-sm" aria-live="polite">
        {estimate ? (
          <dl className="space-y-1.5">
            <div className="flex justify-between text-navy-600">
              <dt>
                {formatPrice(product.dailyRate, product.currency)} × {estimate.days}{' '}
                {estimate.days === 1 ? 'day' : 'days'}
                {quantity > 1 ? ` × ${quantity}` : ''}
              </dt>
              <dd className="tabular-nums">{formatPrice(estimate.rentalTotal, product.currency)}</dd>
            </div>
            {Number(estimate.depositTotal) > 0 && (
              <div className="flex justify-between text-navy-600">
                <dt>Refundable deposit</dt>
                <dd className="tabular-nums">{formatPrice(estimate.depositTotal, product.currency)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-navy-900/10 pt-2 font-semibold text-navy-900">
              <dt>Rental total</dt>
              <dd className="tabular-nums">{formatPrice(estimate.rentalTotal, product.currency)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-navy-500">Choose your dates to see the price.</p>
        )}
      </div>

      {auth.status === 'authenticated' ? (
        <Button
          type="submit"
          className="w-full"
          loading={submitting}
          loadingText="Booking…"
          disabled={Boolean(quantityError) || (periodValid && available === 0)}
        >
          Request booking
        </Button>
      ) : (
        <Link
          to="/login"
          state={{
            from: `${location.pathname}${periodValid ? toQueryString({ start: startDate, end: endDate, quantity }) : ''}`,
          }}
          className="flex w-full items-center justify-center rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-navy-800"
        >
          Sign in to book
        </Link>
      )}
      <p className="text-center text-xs text-navy-400">
        You won’t be charged now. The rental team confirms each request.
      </p>
    </form>
  )
}
