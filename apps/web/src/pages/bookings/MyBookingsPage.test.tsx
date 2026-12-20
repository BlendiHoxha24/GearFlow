import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { json, mockFetch } from '../../test/fetch-mock'
import { bookingFixture } from '../../test/fixtures'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { MyBookingsPage } from './MyBookingsPage'

const page = (items: unknown[]) =>
  json(200, { items, meta: { page: 1, pageSize: 10, total: items.length, totalPages: 1 } })

function renderPage(path = '/bookings') {
  return renderWithAuth(
    [{ path: '/bookings', element: <MyBookingsPage /> }],
    createAuthValue({ status: 'authenticated', user: testUser }),
    [path],
  )
}

describe('MyBookingsPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("lists the customer's bookings", async () => {
    mockFetch({ 'GET /api/v1/bookings': () => page([bookingFixture()]) })
    renderPage()

    expect(await screen.findByText('Canon EOS R5')).toBeInTheDocument()
    expect(screen.getByText('GF-0000B001')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Canon EOS R5/ })).toHaveAttribute(
      'href',
      `/bookings/${bookingFixture().id}`,
    )
  })

  it('filters by status', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/bookings': (url) =>
        page(url.searchParams.get('status') === 'CANCELLED' ? [] : [bookingFixture()]),
    })
    renderPage()
    await screen.findByText('Canon EOS R5')

    await userEvent.click(screen.getByRole('button', { name: 'Cancelled' }))

    expect(await screen.findByText('No cancelled bookings')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('status=CANCELLED'))).toBe(true)
    expect(screen.getByRole('button', { name: 'Cancelled' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('ignores invalid status values in the URL', async () => {
    const fetchMock = mockFetch({ 'GET /api/v1/bookings': () => page([]) })
    renderPage('/bookings?status=HACKED')

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('HACKED')
  })
})
