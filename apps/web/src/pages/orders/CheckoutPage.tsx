import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { clearCart, useCart } from '../../cart/cart-store'
import { SiteFooter } from '../../components/SiteFooter'
import { SiteHeader } from '../../components/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextAreaField } from '../../components/ui/FormControls'
import { EmptyState, Skeleton } from '../../components/ui/States'
import { TextField } from '../../components/ui/TextField'
import { ApiError } from '../../lib/api'
import { formatDay } from '../../lib/dates'
import { formatPrice } from '../../lib/format'
import { LocationPicker } from '../../orders/components/LocationPicker'
import { OrderTotals } from '../../orders/components/OrderTotals'
import {
  EMPTY_DELIVERY_FORM,
  formatAddress,
  toDeliveryDetails,
  validateDelivery,
  type DeliveryErrors,
  type DeliveryField,
  type DeliveryForm,
} from '../../orders/delivery-validation'
import { createOrder } from '../../orders/orders-api'
import type { GeocodeResult, LatLng } from '../../orders/types'
import { useOrderQuote } from '../../orders/useOrderQuote'

const DeliveryMap = lazy(() => import('../../orders/components/DeliveryMap'))

const FORM_ID = 'checkout-form'
const FIELD_ORDER: DeliveryField[] = [
  'firstName',
  'lastName',
  'phone',
  'city',
  'street',
  'houseNumber',
  'apartment',
  'instructions',
]

const card = 'rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]'

/** Generates the idempotency key for this checkout (one per visit of the page). */
function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
      )
}

export function CheckoutPage() {
  const cart = useCart()
  const auth = useAuth()
  const navigate = useNavigate()
  const { quote, ready } = useOrderQuote(cart, 0)
  const user = auth.status === 'authenticated' ? auth.user : null

  // One key per checkout: resubmitting (double click, retry) can't create a second order.
  const [idempotencyKey] = useState(newKey)
  const [form, setForm] = useState<DeliveryForm>(() => ({
    ...EMPTY_DELIVERY_FORM,
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    phone: user?.phone ?? '',
  }))
  const [pin, setPin] = useState<LatLng | null>(null)
  const [touched, setTouched] = useState<Partial<Record<DeliveryField, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<DeliveryErrors>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  const clientErrors = validateDelivery(form)
  const errorFor = (field: DeliveryField) =>
    serverErrors[field] ?? (submitted || touched[field] ? clientErrors[field] : undefined)

  const update = (field: DeliveryField) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setServerErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }
  const field = (name: DeliveryField) => ({
    name,
    value: form[name],
    error: errorFor(name),
    onChange: (e: { target: { value: string } }) => update(name)(e.target.value),
    onBlur: () => setTouched((prev) => ({ ...prev, [name]: true })),
  })

  function fillAddress(address: GeocodeResult['address']) {
    setForm((prev) => ({
      ...prev,
      city: address.city ?? prev.city,
      street: address.street ?? prev.street,
      houseNumber: address.houseNumber ?? prev.houseNumber,
    }))
    setServerErrors({})
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    setSubmitted(true)
    setFormError(undefined)

    const firstInvalid = FIELD_ORDER.find((name) => clientErrors[name])
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus()
      return
    }
    if (!quote.data?.canOrder) {
      setFormError('Some items are not available. Go back to your cart to adjust them.')
      return
    }

    setSubmitting(true)
    try {
      const order = await createOrder({
        idempotencyKey,
        items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        startDate: cart.startDate,
        endDate: cart.endDate,
        delivery: toDeliveryDetails(form, pin),
      })
      navigate(`/orders/${order.id}?placed=1`, { replace: true })
      clearCart()
    } catch (error) {
      setSubmitting(false)
      if (!(error instanceof ApiError)) {
        setFormError('Something went wrong. Your order was not placed. Please try again.')
        return
      }
      const fieldErrors: DeliveryErrors = {}
      for (const name of FIELD_ORDER) {
        const messages = error.fieldErrors[`delivery.${name}`]
        if (messages) fieldErrors[name] = messages[0]
      }
      setServerErrors(fieldErrors)
      if (error.status === 409) quote.reload()
      if (Object.keys(fieldErrors).length === 0) {
        setFormError(
          error.status === 0
            ? 'We could not reach GearFlow. Check your connection and try again; you will not be charged twice.'
            : error.message,
        )
      }
    }
  }

  if (cart.items.length === 0) {
    return (
      <Shell>
        <EmptyState
          title="Your delivery cart is empty"
          description="Add equipment to your cart before checking out."
          action={
            <Link to="/equipment" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
              Browse equipment
            </Link>
          }
        />
      </Shell>
    )
  }
  if (!ready) {
    return (
      <Shell>
        <Alert>Choose a valid rental period in your cart before checking out.</Alert>
        <Link to="/cart" className="mt-4 inline-flex text-sm font-semibold text-forest-700 hover:text-forest-600">
          ← Back to cart
        </Link>
      </Shell>
    )
  }

  const quoteData = quote.data
  const previewAddress = toDeliveryDetails(form, pin)
  const addressComplete = !clientErrors.city && !clientErrors.street && !clientErrors.houseNumber

  return (
    <Shell>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-6">
          <section className={card} aria-labelledby="delivery-details">
            <h2 id="delivery-details" className="font-semibold text-navy-900">
              1. Delivery details
            </h2>
            <p className="mt-1 text-sm text-navy-500">Who receives the equipment, and where.</p>
            <form id={FORM_ID} ref={formRef} noValidate onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
              <TextField label="First name" autoComplete="given-name" maxLength={100} {...field('firstName')} />
              <TextField label="Last name" autoComplete="family-name" maxLength={100} {...field('lastName')} />
              <TextField
                label="Phone number"
                type="tel"
                autoComplete="tel"
                maxLength={32}
                placeholder="+49 30 1234567"
                hint="For the driver to reach you on the delivery day."
                className="sm:col-span-2"
                {...field('phone')}
              />
              <TextField label="City" autoComplete="address-level2" maxLength={100} {...field('city')} />
              <TextField label="Street" autoComplete="address-line1" maxLength={200} {...field('street')} />
              <TextField label="House / building number" maxLength={20} {...field('houseNumber')} />
              <TextField
                label="Apartment (optional)"
                autoComplete="address-line2"
                maxLength={20}
                {...field('apartment')}
              />
              <TextAreaField
                label="Delivery instructions (optional)"
                maxLength={500}
                placeholder="Entrance in the courtyard, ring at 'Workshop'…"
                hint={`${form.instructions.length}/500`}
                className="sm:col-span-2"
                {...field('instructions')}
              />
            </form>
          </section>

          <section className={card} aria-labelledby="delivery-location">
            <h2 id="delivery-location" className="font-semibold text-navy-900">
              2. Delivery location <span className="font-normal text-navy-400">(optional)</span>
            </h2>
            <p className="mt-1 mb-5 text-sm text-navy-500">
              A pin helps our driver find you. You can skip this: the address above is enough.
            </p>
            <LocationPicker pin={pin} onPinChange={setPin} onAddressFound={fillAddress} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <section className={card} aria-labelledby="order-review">
            <h2 id="order-review" className="font-semibold text-navy-900">
              3. Review and confirm
            </h2>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-navy-500">Delivery</dt>
                <dd className="font-medium text-navy-900">{formatDay(cart.startDate)}</dd>
              </div>
              <div>
                <dt className="text-navy-500">Last rental day</dt>
                <dd className="font-medium text-navy-900">{formatDay(cart.endDate)}</dd>
              </div>
            </dl>

            <div className="mt-5" aria-live="polite">
              {quote.error ? (
                <Alert>{quote.error.message}</Alert>
              ) : !quoteData ? (
                <div className="space-y-2">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                  <Skeleton className="h-16" />
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-navy-50 border-y border-navy-50 text-sm">
                    {quoteData.items.map((item) => (
                      <li key={item.productId} className="flex justify-between gap-3 py-2.5">
                        <span className="min-w-0 text-navy-800">
                          <span className="font-medium">{item.quantity} ×</span> {item.name ?? 'Unavailable product'}
                          {item.problem && <span className="block text-xs text-red-700">{item.message}</span>}
                        </span>
                        <span className="shrink-0 text-navy-900 tabular-nums">
                          {item.lineTotal ? formatPrice(item.lineTotal, quoteData.currency) : '–'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <OrderTotals {...quoteData} className="mt-4" />
                </>
              )}
            </div>

            <div className="mt-5 rounded-xl bg-sand-100 p-4 text-sm">
              <p className="font-medium text-navy-900">Delivering to</p>
              {addressComplete ? (
                <p className="mt-1 text-navy-700">{formatAddress(previewAddress)}</p>
              ) : (
                <p className="mt-1 text-navy-500">Enter the street, house number and city.</p>
              )}
              {pin ? (
                <div className="mt-3">
                  <Suspense fallback={<Skeleton className="h-36 rounded-xl" />}>
                    <DeliveryMap position={pin} readOnly label="Preview of the delivery location" className="h-36" />
                  </Suspense>
                </div>
              ) : (
                <p className="mt-2 text-xs text-navy-500">No map pin: we’ll deliver to the address above.</p>
              )}
            </div>

            {formError && (
              <div className="mt-5">
                <Alert>{formError}</Alert>
              </div>
            )}
            {quoteData && !quoteData.canOrder && (
              <div className="mt-5">
                <Alert>
                  {quoteData.delivery.enabled
                    ? 'Some items are no longer available for these dates.'
                    : 'Home delivery isn’t available at the moment.'}{' '}
                  <Link to="/cart" className="font-semibold underline">
                    Back to cart
                  </Link>
                </Alert>
              </div>
            )}

            <Button
              type="submit"
              form={FORM_ID}
              className="mt-6 w-full"
              loading={submitting}
              loadingText="Placing your order…"
              disabled={!quoteData?.canOrder || quote.loading}
            >
              {quoteData ? `Place order · ${formatPrice(quoteData.total, quoteData.currency)}` : 'Place order'}
            </Button>
            <p className="mt-3 text-center text-xs text-navy-500">
              You pay on delivery. The refundable deposit is collected when the equipment arrives.
            </p>
            <Link to="/cart" className="mt-4 block text-center text-sm font-medium text-navy-600 hover:text-navy-900">
              ← Edit cart
            </Link>
          </section>
        </aside>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-sm font-semibold text-forest-600">Home delivery</p>
          <h1 className="mt-1 mb-8 text-3xl font-semibold tracking-tight text-navy-900">Checkout</h1>
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
