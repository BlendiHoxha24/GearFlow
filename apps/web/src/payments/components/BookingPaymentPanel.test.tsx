import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { json, mockFetch } from '../../test/fetch-mock'
import { bookingFixture } from '../../test/fixtures'
import type { BookingPayment } from '../../bookings/types'
import { BookingPaymentPanel } from './BookingPaymentPanel'

vi.mock('./PayPalCheckout', () => ({ PayPalCheckout: () => <div>PayPal checkout</div> }))

const completed: BookingPayment = {
  id: 'pay-1',
  status: 'COMPLETED',
  amount: '153.00',
  currency: 'EUR',
  provider: 'PAYPAL',
  providerOrderId: '5O190127TN364715T',
  providerCaptureId: '3C679366HH908993F',
  failureReason: null,
  paidAt: '2026-12-02T10:00:00.000Z',
  refundedAt: null,
  createdAt: '2026-12-02T09:58:00.000Z',
}

const TEST_LABEL = 'TEST PAYMENT – NO REAL MONEY'
const payable = { cancel: true, edit: true, pay: true, transitions: [] }
const config = (demoPayments: boolean) => ({
  enabled: false,
  clientId: null,
  currency: 'EUR',
  environment: 'sandbox',
  demoPayments,
})

function renderPanel(booking = bookingFixture(), admin = false) {
  render(
    <MemoryRouter initialEntries={['/bookings/book-1']}>
      <Routes>
        <Route
          path="/bookings/:id"
          element={<BookingPaymentPanel booking={booking} admin={admin} onPaymentChange={vi.fn()} />}
        />
        <Route path="/payments/:id/success" element={<p>Success page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('BookingPaymentPanel', () => {
  beforeEach(() => {
    mockFetch({ 'GET /api/v1/payments/config': () => json(200, config(false)) })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('offers PayPal checkout when the server allows paying', async () => {
    renderPanel(bookingFixture({ permissions: { cancel: true, edit: true, pay: true, transitions: [] } }))
    expect(await screen.findByText('PayPal checkout')).toBeInTheDocument()
    expect(screen.getByText('Unpaid')).toBeInTheDocument()
  })

  it('shows a receipt link instead of checkout once paid', () => {
    renderPanel(bookingFixture({ paymentStatus: 'PAID', payments: [completed] }))
    expect(screen.queryByText('PayPal checkout')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View receipt' })).toHaveAttribute('href', '/payments/pay-1')
  })

  it('never shows checkout to admins and lists every attempt with PayPal IDs', () => {
    renderPanel(
      bookingFixture({
        paymentStatus: 'PAID',
        permissions: { cancel: true, edit: false, pay: true, transitions: [] },
        payments: [
          completed,
          { ...completed, id: 'pay-0', status: 'CANCELLED', providerOrderId: '8AB12345CD678901E', providerCaptureId: null, paidAt: null, failureReason: 'Cancelled by the customer at PayPal' },
        ],
      }),
      true,
    )
    expect(screen.queryByText('PayPal checkout')).not.toBeInTheDocument()
    expect(screen.getByText('Order 5O190127TN364715T', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('Capture 3C679366HH908993F')).toBeInTheDocument()
    expect(screen.getByText('Cancelled by the customer at PayPal')).toBeInTheDocument()
  })

  describe('test payments', () => {
    const demoPayment: BookingPayment = {
      ...completed,
      id: 'pay-demo',
      provider: 'DEMO',
      providerOrderId: null,
      providerCaptureId: null,
    }

    it('offers a clearly labelled test payment when the API enables it', async () => {
      const fetchMock = mockFetch({
        'GET /api/v1/payments/config': () => json(200, config(true)),
        'POST /api/v1/payments/demo/complete': () =>
          json(201, { id: 'pay-demo', status: 'COMPLETED', provider: 'DEMO', testPayment: true }),
      })
      const booking = bookingFixture({ permissions: payable })
      renderPanel(booking)

      expect(await screen.findByText(TEST_LABEL)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Complete test payment (no real money)' }))

      expect(await screen.findByText('Success page')).toBeInTheDocument()
      const [, init] = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/payments/demo/complete'))!
      // Only the booking is sent; the server decides the amount.
      expect(JSON.parse(String(init?.body))).toEqual({ bookingId: booking.id })
    })

    it('shows why a test payment was refused', async () => {
      mockFetch({
        'GET /api/v1/payments/config': () => json(200, config(true)),
        'POST /api/v1/payments/demo/complete': () =>
          json(409, { statusCode: 409, message: 'This booking has already been paid' }),
      })
      renderPanel(bookingFixture({ permissions: payable }))

      fireEvent.click(await screen.findByRole('button', { name: 'Complete test payment (no real money)' }))
      expect(await screen.findByText('This booking has already been paid')).toBeInTheDocument()
    })

    it('is not offered when the API disables it (production)', async () => {
      const fetchMock = mockFetch({ 'GET /api/v1/payments/config': () => json(200, config(false)) })
      renderPanel(bookingFixture({ permissions: payable }))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      await screen.findByText('PayPal checkout')
      expect(screen.queryByText(TEST_LABEL)).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /test payment/i })).not.toBeInTheDocument()
    })

    it('is not offered when the booking cannot be paid', () => {
      mockFetch({ 'GET /api/v1/payments/config': () => json(200, config(true)) })
      renderPanel(bookingFixture({ permissions: { ...payable, pay: false } }))
      expect(screen.queryByRole('button', { name: /test payment/i })).not.toBeInTheDocument()
    })

    it('is never offered to admins, who see test payments labelled', () => {
      mockFetch({ 'GET /api/v1/payments/config': () => json(200, config(true)) })
      renderPanel(
        bookingFixture({
          paymentStatus: 'PAID',
          paidWithTestPayment: true,
          permissions: payable,
          payments: [demoPayment],
        }),
        true,
      )
      expect(screen.queryByRole('button', { name: /test payment/i })).not.toBeInTheDocument()
      // Booking header and the payment row both carry the label.
      expect(screen.getAllByText(TEST_LABEL)).toHaveLength(2)
    })

    it('tells admins a cancelled test-paid booking needs no refund', () => {
      renderPanel(
        bookingFixture({ status: 'CANCELLED', paymentStatus: 'PAID', paidWithTestPayment: true, payments: [demoPayment] }),
        true,
      )
      expect(screen.getByText(/No real money was taken, so there is nothing to refund/)).toBeInTheDocument()
      expect(screen.queryByText(/Issue the refund in the PayPal Sandbox dashboard/)).not.toBeInTheDocument()
    })

    it('describes a test payment to the customer as such', () => {
      renderPanel(bookingFixture({ paymentStatus: 'PAID', paidWithTestPayment: true, payments: [demoPayment] }))
      expect(screen.getByText(/Test payment of/)).toBeInTheDocument()
      expect(screen.getByText(TEST_LABEL)).toBeInTheDocument()
    })
  })

  it('warns admins when a paid booking was cancelled and needs a refund', () => {
    renderPanel(bookingFixture({ status: 'CANCELLED', paymentStatus: 'PAID', payments: [completed] }), true)
    expect(screen.getByText(/Issue the refund in the PayPal Sandbox dashboard/)).toBeInTheDocument()
  })
})
