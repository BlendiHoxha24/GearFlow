import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { json, mockFetch } from '../../test/fetch-mock'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { DashboardPage } from './DashboardPage'

const range = { from: '2026-01-01', to: '2026-12-02', timeZone: 'Europe/Berlin' }

const summary = {
  range,
  currency: 'EUR',
  revenue: { total: '12340.50', payments: 42, averagePayment: '293.82' },
  testPayments: { total: '0.00', payments: 0 },
  bookings: { total: 57, byStatus: { PENDING: 6, CONFIRMED: 20, ACTIVE: 3, COMPLETED: 24, CANCELLED: 4 } },
  customers: { total: 130, newInRange: 18 },
  products: { total: 25, active: 22 },
}

const revenue = {
  range,
  currency: 'EUR',
  total: '12340.50',
  months: [
    { month: '2026-10', revenue: '4000.00', payments: 12 },
    { month: '2026-11', revenue: '8340.50', payments: 30 },
  ],
}

const bookings = {
  range,
  total: 57,
  byStatus: [
    { status: 'PENDING', count: 6 },
    { status: 'CONFIRMED', count: 20 },
    { status: 'ACTIVE', count: 3 },
    { status: 'COMPLETED', count: 24 },
    { status: 'CANCELLED', count: 4 },
  ],
  recent: {
    items: [
      {
        id: 'book-1',
        reference: 'GF-0000B001',
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        quantity: 2,
        totalAmount: '153.00',
        currency: 'EUR',
        createdAt: '2026-12-01T10:00:00.000Z',
        product: { id: 'prod-1', name: 'Canon EOS R5' },
        customer: { id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
      },
    ],
    meta: { page: 1, pageSize: 8, total: 57, totalPages: 8 },
  },
}

const top = {
  range,
  currency: 'EUR',
  items: [
    {
      rank: 1,
      product: { id: 'prod-1', name: 'Canon EOS R5', brand: 'Canon', model: 'R5', status: 'ACTIVE', category: 'Cameras', image: null },
      bookings: 14,
      units: 18,
      bookedValue: '2100.00',
    },
  ],
  meta: { page: 1, pageSize: 6, total: 1, totalPages: 1 },
}

const admin = createAuthValue({ status: 'authenticated', user: { ...testUser, role: 'ADMIN' } })

function routes(overrides: Record<string, (url: URL) => Response> = {}) {
  return mockFetch({
    'GET /api/v1/dashboard/summary': () => json(200, summary),
    'GET /api/v1/dashboard/revenue': () => json(200, revenue),
    'GET /api/v1/dashboard/bookings': () => json(200, bookings),
    'GET /api/v1/dashboard/top-products': () => json(200, top),
    ...overrides,
  })
}

function renderDashboard(path = '/admin') {
  return renderWithAuth([{ path: '/admin', element: <DashboardPage /> }], admin, [path])
}

describe('DashboardPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows KPI tiles from the summary endpoint', async () => {
    routes()
    renderDashboard()

    expect(await screen.findByText(/42 completed payments/)).toBeInTheDocument()
    // The hero tile and the revenue card subtitle both show the total.
    expect(screen.getAllByText(/12,340\.50/)).toHaveLength(2)
    expect(screen.getByText('57')).toBeInTheDocument()
    expect(screen.getByText('130')).toBeInTheDocument()
    expect(screen.getByText('+18 new in this period')).toBeInTheDocument()
    expect(screen.getByText('22 active · 3 inactive')).toBeInTheDocument()
  })

  it('notes that test payments are excluded from revenue', async () => {
    routes({
      'GET /api/v1/dashboard/summary': () =>
        json(200, { ...summary, testPayments: { total: '153.00', payments: 2 } }),
    })
    renderDashboard()

    const note = await screen.findByRole('note')
    expect(note).toHaveTextContent('TEST PAYMENT – NO REAL MONEY')
    expect(note).toHaveTextContent(/2 test payments \(€153\.00\) in this period are excluded from revenue/)
  })

  it('shows no test payment note when there are none', async () => {
    routes()
    renderDashboard()
    await screen.findByText(/42 completed payments/)
    expect(screen.queryByText(/test payments?/)).not.toBeInTheDocument()
  })

  it('requests every widget with the same date range', async () => {
    const fetchMock = routes()
    renderDashboard('/admin?from=2026-03-01&to=2026-03-31')
    await screen.findByText(/42 completed payments/)

    const dashboardCalls = fetchMock.mock.calls
      .map(([url]) => new URL(String(url), 'http://localhost'))
      .filter((url) => url.pathname.startsWith('/api/v1/dashboard/'))
    expect(dashboardCalls).toHaveLength(4)
    for (const url of dashboardCalls) {
      expect(url.searchParams.get('from')).toBe('2026-03-01')
      expect(url.searchParams.get('to')).toBe('2026-03-31')
    }
  })

  it('switching the preset refetches with the new range', async () => {
    const fetchMock = routes()
    renderDashboard()
    await screen.findByText(/42 completed payments/)

    await userEvent.click(screen.getByRole('button', { name: 'Year to date' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) => {
          const u = new URL(String(url), 'http://localhost')
          return u.pathname === '/api/v1/dashboard/summary' && u.searchParams.get('from')?.endsWith('-01-01')
        }),
      ).toBe(true),
    )
    expect(screen.getByRole('button', { name: 'Year to date' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('offers table views of the charts', async () => {
    routes()
    renderDashboard()
    await screen.findByText(/42 completed payments/)

    const revenueCard = screen.getByRole('heading', { name: 'Revenue by month' }).closest('section')!
    await userEvent.click(within(revenueCard).getByRole('button', { name: 'Show table' }))
    expect(within(revenueCard).getByText(/8,340\.50/)).toBeInTheDocument()

    const statusCard = screen.getByRole('heading', { name: 'Bookings by status' }).closest('section')!
    await userEvent.click(within(statusCard).getByRole('button', { name: 'Show table' }))
    expect(within(statusCard).getByRole('cell', { name: 'Completed' })).toBeInTheDocument()
    expect(within(statusCard).getByRole('cell', { name: '42%' })).toBeInTheDocument() // 24 of 57
  })

  it('lists recent bookings and the most rented products', async () => {
    routes()
    renderDashboard()

    expect(await screen.findByRole('link', { name: 'GF-0000B001' })).toHaveAttribute('href', '/admin/bookings/book-1')
    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Canon EOS R5: 14 bookings' })).toBeInTheDocument()
    expect(screen.getByText(/2,100\.00 booked/)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'bookings pages' })).toBeInTheDocument()
  })

  it('shows empty states when there is no data in the range', async () => {
    routes({
      'GET /api/v1/dashboard/revenue': () => json(200, { ...revenue, total: '0.00', months: [] }),
      'GET /api/v1/dashboard/bookings': () =>
        json(200, {
          ...bookings,
          total: 0,
          byStatus: bookings.byStatus.map((s) => ({ ...s, count: 0 })),
          recent: { items: [], meta: { page: 1, pageSize: 8, total: 0, totalPages: 0 } },
        }),
      'GET /api/v1/dashboard/top-products': () => json(200, { ...top, items: [], meta: { ...top.meta, total: 0 } }),
    })
    renderDashboard()

    expect(await screen.findByText('No revenue in this period')).toBeInTheDocument()
    expect(screen.getByText('No bookings in this period')).toBeInTheDocument()
    expect(screen.getByText('No bookings yet')).toBeInTheDocument()
    expect(screen.getByText('No rentals in this period')).toBeInTheDocument()
  })

  it('shows an error with retry for a failing widget without hiding the others', async () => {
    let fail = true
    routes({
      'GET /api/v1/dashboard/revenue': () =>
        fail ? json(503, { message: 'The service is temporarily unavailable.' }) : json(200, revenue),
    })
    renderDashboard()

    expect(await screen.findByText('The service is temporarily unavailable.')).toBeInTheDocument()
    expect(screen.getByText(/42 completed payments/)).toBeInTheDocument()

    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByText('The service is temporarily unavailable.')).not.toBeInTheDocument())
  })
})
