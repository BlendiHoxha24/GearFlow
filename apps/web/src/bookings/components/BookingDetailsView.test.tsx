import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { json, mockFetch } from '../../test/fetch-mock'
import { bookingFixture } from '../../test/fixtures'
import type { Booking } from '../types'
import { BookingDetailsView } from './BookingDetailsView'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

function renderView(booking: Booking, admin = false) {
  const onChange = vi.fn()
  render(
    <MemoryRouter>
      <BookingDetailsView booking={booking} admin={admin} onChange={onChange} />
    </MemoryRouter>,
  )
  return { onChange }
}

describe('BookingDetailsView', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the stored price breakdown', () => {
    mockFetch({})
    renderView(bookingFixture())
    expect(screen.getByText('GF-0000B001')).toBeInTheDocument()
    expect(screen.getAllByText(/153\.00/).length).toBeGreaterThan(0)
    expect(screen.getByText(/3 days · 2 units/)).toBeInTheDocument()
  })

  it('lets customers cancel after confirming', async () => {
    const fetchMock = mockFetch({
      [`PATCH /api/v1/bookings/${bookingFixture().id}/cancel`]: () =>
        json(200, bookingFixture({ status: 'CANCELLED', permissions: { cancel: false, edit: false, pay: false, transitions: [] } })),
    })
    const { onChange } = renderView(bookingFixture())

    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }))
    const dialogButtons = screen.getAllByRole('button', { name: 'Cancel booking' })
    await userEvent.click(dialogButtons[dialogButtons.length - 1])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: 'CANCELLED' }))
  })

  it('hides cancel when the server does not allow it', () => {
    mockFetch({})
    renderView(
      bookingFixture({ status: 'CONFIRMED', permissions: { cancel: false, edit: false, pay: false, transitions: [] } }),
    )
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(screen.getByText(/can no longer be cancelled online/)).toBeInTheDocument()
  })

  it('shows status actions and customer details to admins', async () => {
    const booking = bookingFixture({ permissions: { cancel: true, edit: true, pay: false, transitions: ['CONFIRMED'] } })
    const fetchMock = mockFetch({
      [`PATCH /api/v1/bookings/${booking.id}`]: () => json(200, { ...booking, status: 'CONFIRMED' }),
    })
    const { onChange } = renderView(booking, true)

    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({ status: 'CONFIRMED' })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: 'CONFIRMED' }))
    expect(await screen.findByText('Booking confirmed.')).toBeInTheDocument()
  })

  it('never shows admin actions to customers, even if transitions are listed', () => {
    mockFetch({})
    renderView(bookingFixture({ permissions: { cancel: false, edit: false, pay: false, transitions: ['CONFIRMED'] } }))
    expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument()
  })

  it('shows API errors from status changes', async () => {
    const booking = bookingFixture({ permissions: { cancel: false, edit: false, pay: false, transitions: ['ACTIVE'] } })
    mockFetch({
      [`PATCH /api/v1/bookings/${booking.id}`]: () =>
        json(409, { message: 'The rental period has not started yet' }),
    })
    renderView(booking, true)

    await userEvent.click(screen.getByRole('button', { name: 'Mark as picked up' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The rental period has not started yet')
  })
})
