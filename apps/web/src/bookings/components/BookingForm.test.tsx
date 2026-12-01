import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { json, mockFetch } from '../../test/fetch-mock'
import { bookingFixture, productFixture } from '../../test/fixtures'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { addDays, localToday } from '../estimate'
import { BookingForm } from './BookingForm'

const start = addDays(localToday(), 10)
const end = addDays(start, 2) // 3 days

function renderForm(authenticated = true) {
  return renderWithAuth(
    [
      { path: '/equipment/:id', element: <BookingForm product={productFixture} /> },
      { path: '/bookings/:id/confirmed', element: <p>Confirmation page</p> },
      { path: '/login', element: <p>Login page</p> },
    ],
    authenticated
      ? createAuthValue({ status: 'authenticated', user: testUser })
      : createAuthValue({ status: 'unauthenticated', user: null }),
    [`/equipment/${productFixture.id}`],
  )
}

function chooseDates() {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: end } })
}

const availability = (available: number) => () =>
  json(200, { productId: productFixture.id, startDate: start, endDate: end, days: 3, stock: 3, available })

describe('BookingForm', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('asks visitors to sign in instead of booking', () => {
    mockFetch({})
    renderForm(false)
    expect(screen.getByRole('link', { name: 'Sign in to book' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button', { name: 'Request booking' })).not.toBeInTheDocument()
  })

  it('shows live availability and a price estimate for the chosen dates', async () => {
    const fetchMock = mockFetch({ 'GET /api/v1/bookings/availability': availability(2) })
    renderForm()

    expect(screen.getByText('Choose your dates to see the price.')).toBeInTheDocument()
    chooseDates()
    await userEvent.selectOptions(screen.getByLabelText('Quantity'), '2')

    expect(await screen.findByText('2 of 3 available for these dates')).toBeInTheDocument()
    // 25.50 × 3 days × 2 = 153.00; deposit 100 × 2 = 200.00
    expect(screen.getAllByText(/153\.00/)).toHaveLength(2)
    expect(screen.getByText(/200\.00/)).toBeInTheDocument()

    // Picking a start date pre-fills the end date, so the latest request has the final range.
    const url = new URL(String(fetchMock.mock.calls.at(-1)![0]), 'http://localhost')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      productId: productFixture.id,
      startDate: start,
      endDate: end,
    })
  })

  it('blocks quantities above what is available', async () => {
    mockFetch({ 'GET /api/v1/bookings/availability': availability(1) })
    renderForm()
    chooseDates()
    await userEvent.selectOptions(screen.getByLabelText('Quantity'), '2')

    expect(await screen.findByText('Only 1 unit is available for these dates')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Request booking' })).toBeDisabled()
  })

  it('disables booking when the product is fully booked', async () => {
    mockFetch({ 'GET /api/v1/bookings/availability': availability(0) })
    renderForm()
    chooseDates()
    expect(await screen.findAllByText('Fully booked for these dates')).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Request booking' })).toBeDisabled()
  })

  it('validates dates before sending anything', async () => {
    const fetchMock = mockFetch({})
    renderForm()
    await userEvent.click(screen.getByRole('button', { name: 'Request booking' }))
    expect(await screen.findByText('Choose a start date')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('creates the booking and opens the confirmation page', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/bookings/availability': availability(3),
      'POST /api/v1/bookings': () => json(201, bookingFixture()),
    })
    renderForm()
    chooseDates()
    await userEvent.selectOptions(screen.getByLabelText('Quantity'), '2')
    await screen.findByText('3 of 3 available for these dates')
    await userEvent.click(screen.getByRole('button', { name: 'Request booking' }))

    expect(await screen.findByText('Confirmation page')).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    // Only the request is sent; prices are calculated by the server.
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      productId: productFixture.id,
      startDate: start,
      endDate: end,
      quantity: 2,
    })
  })

  it('shows the server message when units were taken meanwhile', async () => {
    let free = 3
    mockFetch({
      'GET /api/v1/bookings/availability': () => availability(free)(),
      'POST /api/v1/bookings': () => {
        free = 0
        return json(409, {
          message: 'This product is fully booked for the selected dates',
          errors: { quantity: ['This product is fully booked for the selected dates'] },
        })
      },
    })
    renderForm()
    chooseDates()
    await screen.findByText('3 of 3 available for these dates')
    await userEvent.click(screen.getByRole('button', { name: 'Request booking' }))

    expect(await screen.findByText('This product is fully booked for the selected dates')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Fully booked for these dates')).toBeInTheDocument())
  })
})
