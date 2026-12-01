import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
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

function renderPanel(booking = bookingFixture(), admin = false) {
  render(
    <MemoryRouter>
      <BookingPaymentPanel booking={booking} admin={admin} onPaymentChange={vi.fn()} />
    </MemoryRouter>,
  )
}

describe('BookingPaymentPanel', () => {
  afterEach(cleanup)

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

  it('warns admins when a paid booking was cancelled and needs a refund', () => {
    renderPanel(bookingFixture({ status: 'CANCELLED', paymentStatus: 'PAID', payments: [completed] }), true)
    expect(screen.getByText(/Issue the refund in the PayPal Sandbox dashboard/)).toBeInTheDocument()
  })
})
