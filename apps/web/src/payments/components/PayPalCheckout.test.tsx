import { act, cleanup, screen } from '@testing-library/react'
import { json, mockFetch } from '../../test/fetch-mock'
import { bookingFixture } from '../../test/fixtures'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { PayPalCheckout } from './PayPalCheckout'

// Test double for the PayPal JS SDK: renders a placeholder and exposes the
// callbacks GearFlow passes to <PayPalButtons> so tests can drive the flow.
type ButtonProps = {
  createOrder: () => Promise<string>
  onApprove: (data: { orderID: string }, actions: { restart: () => void }) => Promise<void>
  onCancel: (data: { orderID?: string }) => Promise<void>
  onError: (error: unknown) => void
}
const sdk = vi.hoisted(() => ({ props: undefined as ButtonProps | undefined, options: undefined as unknown }))

vi.mock('@paypal/react-paypal-js', () => ({
  PayPalScriptProvider: ({ children, options }: { children: React.ReactNode; options: unknown }) => {
    sdk.options = options
    return <div data-testid="paypal-sdk">{children}</div>
  },
  usePayPalScriptReducer: () => [{ isPending: false, isRejected: false }],
  PayPalButtons: (props: ButtonProps) => {
    sdk.props = props
    return <div>PayPal buttons</div>
  },
}))

const ORDER_ID = '5O190127TN364715T'
const booking = bookingFixture({ permissions: { cancel: true, edit: true, pay: true, transitions: [] } })
const payment = (status: string, extra: Record<string, unknown> = {}) => ({
  id: 'pay-1',
  status,
  amount: '153.00',
  currency: 'EUR',
  booking: { id: booking.id },
  ...extra,
})

const enabledConfig = () =>
  json(200, { enabled: true, clientId: 'sandbox-client-id', currency: 'EUR', environment: 'sandbox' })

function renderCheckout() {
  const onPaymentChange = vi.fn()
  renderWithAuth(
    [
      { path: '/bookings/:id', element: <PayPalCheckout booking={booking} onPaymentChange={onPaymentChange} /> },
      { path: '/payments/:id/success', element: <p>Success page</p> },
    ],
    createAuthValue({ status: 'authenticated', user: testUser }),
    [`/bookings/${booking.id}`],
  )
  return { onPaymentChange }
}

describe('PayPalCheckout', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    sdk.props = undefined
  })

  it('explains when online payment is not configured and does not load PayPal', async () => {
    mockFetch({
      'GET /api/v1/payments/config': () =>
        json(200, { enabled: false, clientId: null, currency: 'EUR', environment: 'sandbox' }),
    })
    renderCheckout()

    expect(await screen.findByText(/Online payment is not available/)).toBeInTheDocument()
    expect(screen.queryByTestId('paypal-sdk')).not.toBeInTheDocument()
  })

  it('loads the SDK with the public client ID in EUR capture mode', async () => {
    mockFetch({ 'GET /api/v1/payments/config': enabledConfig })
    renderCheckout()

    expect(await screen.findByText('PayPal buttons')).toBeInTheDocument()
    expect(sdk.options).toMatchObject({ clientId: 'sandbox-client-id', currency: 'EUR', intent: 'capture' })
  })

  it('creates the order on the server, sending only the booking ID', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/create-order': () =>
        json(201, { paymentId: 'pay-1', orderId: ORDER_ID, amount: '153.00', currency: 'EUR' }),
    })
    renderCheckout()
    await screen.findByText('PayPal buttons')

    const orderId = await sdk.props!.createOrder()

    expect(orderId).toBe(ORDER_ID)
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]!.body))).toEqual({ bookingId: booking.id })
  })

  it('captures the approved order and opens the success page', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/capture-order': () => json(200, payment('COMPLETED')),
    })
    const { onPaymentChange } = renderCheckout()
    await screen.findByText('PayPal buttons')

    await act(() => sdk.props!.onApprove({ orderID: ORDER_ID }, { restart: vi.fn() }))

    expect(await screen.findByText('Success page')).toBeInTheDocument()
    expect(onPaymentChange).toHaveBeenCalled()
    const post = fetchMock.mock.calls.find(([url]) => String(url).includes('capture-order'))!
    expect(JSON.parse(String(post[1]!.body))).toEqual({ orderId: ORDER_ID })
  })

  it('restarts PayPal when the payment method is declined', async () => {
    mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/capture-order': () =>
        json(422, { message: 'Your payment method was declined. Please choose another way to pay.', code: 'INSTRUMENT_DECLINED' }),
    })
    renderCheckout()
    await screen.findByText('PayPal buttons')
    const restart = vi.fn()

    await act(() => sdk.props!.onApprove({ orderID: ORDER_ID }, { restart }))

    expect(restart).toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Your payment method was declined')
  })

  it('shows server errors such as an amount mismatch', async () => {
    mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/capture-order': () =>
        json(400, { message: 'The PayPal order does not match this booking. No money was taken.' }),
    })
    renderCheckout()
    await screen.findByText('PayPal buttons')

    await act(() => sdk.props!.onApprove({ orderID: ORDER_ID }, { restart: vi.fn() }))

    expect(screen.getByRole('alert')).toHaveTextContent('does not match this booking')
    expect(screen.queryByText('Success page')).not.toBeInTheDocument()
  })

  it('reports a failed capture without navigating', async () => {
    mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/capture-order': () =>
        json(200, payment('FAILED', { failureReason: 'PayPal declined the payment' })),
    })
    renderCheckout()
    await screen.findByText('PayPal buttons')

    await act(() => sdk.props!.onApprove({ orderID: ORDER_ID }, { restart: vi.fn() }))

    expect(screen.getByRole('alert')).toHaveTextContent('PayPal declined the payment')
  })

  it('records a cancelled checkout on the server', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/payments/config': enabledConfig,
      'POST /api/v1/payments/paypal/cancel-order': () => json(200, payment('CANCELLED')),
    })
    const { onPaymentChange } = renderCheckout()
    await screen.findByText('PayPal buttons')

    await act(() => sdk.props!.onCancel({ orderID: ORDER_ID }))

    expect(screen.getByRole('alert')).toHaveTextContent('Payment cancelled. You have not been charged.')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('cancel-order'))).toBe(true)
    expect(onPaymentChange).toHaveBeenCalled()
  })

  it('handles SDK errors', async () => {
    mockFetch({ 'GET /api/v1/payments/config': enabledConfig })
    renderCheckout()
    await screen.findByText('PayPal buttons')

    act(() => sdk.props!.onError(new Error('popup closed unexpectedly')))

    expect(screen.getByRole('alert')).toHaveTextContent('PayPal could not process the payment')
  })
})
