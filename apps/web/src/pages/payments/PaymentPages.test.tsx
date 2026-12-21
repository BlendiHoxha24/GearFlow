import { cleanup, screen } from '@testing-library/react'
import { json, mockFetch } from '../../test/fetch-mock'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { PaymentHistoryPage } from './PaymentHistoryPage'
import { PaymentSuccessPage } from './PaymentPages'

const payment = (status: string) => ({
  id: '0193b0a0-0000-7000-8000-000000000001',
  status,
  provider: 'PAYPAL',
  amount: '153.00',
  currency: 'EUR',
  providerOrderId: '5O190127TN364715T',
  providerCaptureId: status === 'COMPLETED' ? '3C679366HH908993F' : null,
  failureReason: status === 'CANCELLED' ? 'Cancelled by the customer at PayPal' : null,
  paidAt: status === 'COMPLETED' ? '2026-12-02T10:00:00.000Z' : null,
  refundedAt: null,
  createdAt: '2026-12-02T09:58:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
  booking: {
    id: 'book-1',
    reference: 'GF-0000B001',
    status: 'CONFIRMED',
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    quantity: 2,
    product: { id: 'prod-1', name: 'Canon EOS R5' },
    customer: { id: 'user-1', email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
  },
})

const testPayment = () => ({
  ...payment('COMPLETED'),
  id: '0193b0a0-0000-7000-8000-0000000000de',
  provider: 'DEMO',
  testPayment: true,
  providerOrderId: null,
  providerCaptureId: null,
})

const auth = createAuthValue({ status: 'authenticated', user: testUser })

describe('payment pages', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('confirms a completed payment using the status from the API', async () => {
    mockFetch({ 'GET /api/v1/payments/0193b0a0-0000-7000-8000-000000000001': () => json(200, payment('COMPLETED')) })
    renderWithAuth([{ path: '/payments/:id/success', element: <PaymentSuccessPage /> }], auth, [
      '/payments/0193b0a0-0000-7000-8000-000000000001/success',
    ])

    expect(await screen.findByText('Payment successful')).toBeInTheDocument()
    expect(screen.getByText('3C679366HH908993F')).toBeInTheDocument()
  })

  it('does not claim success for a payment that was not completed', async () => {
    mockFetch({ 'GET /api/v1/payments/0193b0a0-0000-7000-8000-000000000001': () => json(200, payment('CANCELLED')) })
    renderWithAuth([{ path: '/payments/:id/success', element: <PaymentSuccessPage /> }], auth, [
      '/payments/0193b0a0-0000-7000-8000-000000000001/success',
    ])

    expect(await screen.findByText('Payment not completed')).toBeInTheDocument()
    expect(screen.getByText('This payment was cancelled. No money was taken.')).toBeInTheDocument()
  })

  it('labels a simulated test payment everywhere on the success page', async () => {
    mockFetch({ 'GET /api/v1/payments/0193b0a0-0000-7000-8000-0000000000de': () => json(200, testPayment()) })
    renderWithAuth([{ path: '/payments/:id/success', element: <PaymentSuccessPage /> }], auth, [
      '/payments/0193b0a0-0000-7000-8000-0000000000de/success',
    ])

    expect(await screen.findByText('Test payment successful')).toBeInTheDocument()
    expect(screen.queryByText('Payment successful')).not.toBeInTheDocument()
    expect(screen.getByText(/no real money was charged/i, { selector: 'h1 + p' })).toBeInTheDocument()
    expect(screen.getByText('Test payment (simulated, no PayPal)')).toBeInTheDocument()
    expect(screen.getAllByText(/TEST PAYMENT – NO REAL MONEY/).length).toBeGreaterThanOrEqual(2)
  })

  it('marks test payments in the payment history', async () => {
    mockFetch({
      'GET /api/v1/payments': () =>
        json(200, {
          items: [payment('COMPLETED'), testPayment()],
          meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
        }),
    })
    renderWithAuth([{ path: '/account/payments', element: <PaymentHistoryPage /> }], auth, ['/account/payments'])

    expect(await screen.findAllByText('Canon EOS R5')).toHaveLength(2)
    // Only the simulated payment carries the label.
    expect(screen.getAllByText('TEST PAYMENT – NO REAL MONEY')).toHaveLength(1)
  })

  it('shows not found for payments the user cannot access', async () => {
    mockFetch({ 'GET /api/v1/payments/0193b0a0-0000-7000-8000-000000000001': () => json(404, { message: 'Payment not found' }) })
    renderWithAuth([{ path: '/payments/:id/success', element: <PaymentSuccessPage /> }], auth, [
      '/payments/0193b0a0-0000-7000-8000-000000000001/success',
    ])
    expect(await screen.findByText('Payment not found')).toBeInTheDocument()
  })

  it('shows not found for a malformed payment address without asking the server', async () => {
    const fetchMock = mockFetch({})
    renderWithAuth([{ path: '/payments/:id/success', element: <PaymentSuccessPage /> }], auth, [
      '/payments/not-an-id/success',
    ])
    expect(await screen.findByText('Payment not found')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('not-an-id'), expect.anything())
  })

  it('lists payment history', async () => {
    mockFetch({
      'GET /api/v1/payments': () =>
        json(200, {
          items: [payment('COMPLETED'), { ...payment('FAILED'), id: '0193b0a0-0000-7000-8000-000000000002' }],
          meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
        }),
    })
    renderWithAuth([{ path: '/account/payments', element: <PaymentHistoryPage /> }], auth, ['/account/payments'])

    expect(await screen.findAllByText('Canon EOS R5')).toHaveLength(2)
    expect(screen.getByText('Paid')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
  })
})
