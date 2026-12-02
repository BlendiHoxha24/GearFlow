import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AdminDeliverySettingsPage } from '../admin/AdminDeliverySettingsPage'
import { AdminOrderDetailsPage } from '../admin/AdminOrderDetailsPage'
import { AdminOrdersPage } from '../admin/AdminOrdersPage'
import { json, mockFetch } from '../../test/fetch-mock'
import { orderFixture } from '../../test/order-fixtures'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { MyOrdersPage } from './MyOrdersPage'
import { OrderDetailsPage } from './OrderDetailsPage'

vi.mock('../../orders/components/DeliveryMap', () => {
  const Map = ({ position }: { position: { latitude: number; longitude: number } | null }) => (
    <div data-testid="map">{position ? `pin ${position.latitude},${position.longitude}` : 'no pin'}</div>
  )
  return { default: Map, DeliveryMap: Map }
})

const customer = createAuthValue({ status: 'authenticated', user: testUser })
const admin = createAuthValue({ status: 'authenticated', user: { ...testUser, role: 'ADMIN' } })
const ORDER = orderFixture()
const page = (items = [ORDER]) => ({ items, meta: { page: 1, pageSize: 10, total: items.length, totalPages: 1 } })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('customer order pages', () => {
  it('lists the customer’s orders', async () => {
    mockFetch({ 'GET /api/v1/orders': () => json(200, page()) })
    renderWithAuth([{ path: '/orders', element: <MyOrdersPage /> }], customer, ['/orders'])

    expect(await screen.findByText('ORD-7K3M9QX2')).toBeInTheDocument()
    expect(screen.getByText('2 × Canon EOS R5')).toBeInTheDocument()
    expect(screen.getByText('€549.00')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getByText('Pending')).toBeInTheDocument()
  })

  it('shows an empty state without orders', async () => {
    mockFetch({ 'GET /api/v1/orders': () => json(200, page([])) })
    renderWithAuth([{ path: '/orders', element: <MyOrdersPage /> }], customer, ['/orders'])
    expect(await screen.findByText('No delivery orders yet')).toBeInTheDocument()
  })

  it('confirms a new order with its status, address, location and totals', async () => {
    mockFetch({ [`GET /api/v1/orders/${ORDER.id}`]: () => json(200, ORDER) })
    renderWithAuth([{ path: '/orders/:id', element: <OrderDetailsPage /> }], customer, [`/orders/${ORDER.id}?placed=1`])

    expect(await screen.findByText(/your order ORD-7K3M9QX2 is placed/)).toBeInTheDocument()
    expect(screen.getByText('Unter den Linden 12a, Apt 4B')).toBeInTheDocument()
    expect(screen.getByText('Ring twice')).toBeInTheDocument()
    expect(await screen.findByTestId('map')).toHaveTextContent('pin 52.517037,13.388861')
    expect(screen.getByRole('link', { name: /Open location in OpenStreetMap/ })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/?mlat=52.517037&mlon=13.388861#map=18/52.517037/13.388861',
    )
    expect(screen.getByText('€15.00')).toBeInTheDocument()
    expect(screen.getAllByText('€549.00').length).toBeGreaterThan(0)
    // Customers never get status controls.
    expect(screen.queryByRole('button', { name: /Confirm order/ })).not.toBeInTheDocument()
  })

  it("reports another customer's order as not found", async () => {
    mockFetch({ [`GET /api/v1/orders/${ORDER.id}`]: () => json(404, { statusCode: 404, message: 'Order not found' }) })
    renderWithAuth([{ path: '/orders/:id', element: <OrderDetailsPage /> }], customer, [`/orders/${ORDER.id}`])
    expect(await screen.findByText('Order not found')).toBeInTheDocument()
    expect(screen.getByText('This order doesn’t exist or isn’t yours.')).toBeInTheDocument()
  })

  it('links to an address search when no pin was set', async () => {
    const noPin = orderFixture({ delivery: { ...ORDER.delivery!, latitude: null, longitude: null } })
    mockFetch({ [`GET /api/v1/orders/${ORDER.id}`]: () => json(200, noPin) })
    renderWithAuth([{ path: '/orders/:id', element: <OrderDetailsPage /> }], customer, [`/orders/${ORDER.id}`])
    expect(await screen.findByRole('link', { name: /Find the address in OpenStreetMap/ })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/search?query=Unter%20den%20Linden%2012a%2C%20Berlin',
    )
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
  })
})

describe('admin order management', () => {
  it('searches and filters all orders', async () => {
    const fetchMock = mockFetch({ 'GET /api/v1/orders': () => json(200, page()) })
    renderWithAuth([{ path: '/admin/orders', element: <AdminOrdersPage /> }], admin, ['/admin/orders?status=PENDING&q=berlin'])

    expect(await screen.findByText('ORD-7K3M9QX2')).toBeInTheDocument()
    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    expect(screen.getByText(/incl\. €15\.00 delivery/)).toBeInTheDocument()
    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ status: 'PENDING', q: 'berlin', sort: 'newest' })
  })

  it('changes the status with the allowed transitions only', async () => {
    const pending = orderFixture({ allowedTransitions: ['CONFIRMED', 'CANCELLED'] })
    const fetchMock = mockFetch({
      [`GET /api/v1/orders/${ORDER.id}`]: () => json(200, pending),
      [`PATCH /api/v1/orders/${ORDER.id}/status`]: () =>
        json(200, orderFixture({ status: 'CONFIRMED', confirmedAt: '2026-12-02T11:00:00.000Z', allowedTransitions: ['PREPARING', 'CANCELLED'] })),
    })
    renderWithAuth([{ path: '/admin/orders/:id', element: <AdminOrderDetailsPage /> }], admin, [`/admin/orders/${ORDER.id}`])

    expect(await screen.findByText('+49 30 1234567')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as shipped' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }))

    expect(await screen.findByRole('button', { name: 'Start preparing' })).toBeInTheDocument()
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ status: 'CONFIRMED' })
  })

  it('asks for confirmation before cancelling and shows server errors', async () => {
    const preparing = orderFixture({ status: 'PREPARING', allowedTransitions: ['SHIPPED', 'CANCELLED'] })
    mockFetch({
      [`GET /api/v1/orders/${ORDER.id}`]: () => json(200, preparing),
      [`PATCH /api/v1/orders/${ORDER.id}/status`]: () =>
        json(409, { statusCode: 409, message: 'Some equipment in this order has already been handed over.' }),
    })
    // jsdom has no <dialog> modal support.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true
    }
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false
    }
    renderWithAuth([{ path: '/admin/orders/:id', element: <AdminOrderDetailsPage /> }], admin, [`/admin/orders/${ORDER.id}`])

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }))
    const dialog = await screen.findByRole('dialog', { hidden: true })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel order', hidden: true }))
    expect(await within(dialog).findByText(/already been handed over/)).toBeInTheDocument()
  })

  it('saves the delivery fee and rejects invalid amounts', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/delivery/settings': () =>
        json(200, { enabled: false, pricingMode: 'FIXED', fixedFee: '0.00', currency: 'EUR', updatedAt: null }),
      'PUT /api/v1/delivery/settings': () =>
        json(200, { enabled: true, pricingMode: 'FIXED', fixedFee: '12.50', currency: 'EUR', updatedAt: '2026-12-02T10:00:00.000Z' }),
    })
    renderWithAuth([{ path: '/admin/delivery', element: <AdminDeliverySettingsPage /> }], admin, ['/admin/delivery'])

    const fee = await screen.findByLabelText('Delivery fee per order (EUR)')
    fireEvent.change(fee, { target: { value: '-3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText(/Enter an amount between 0 and 10,000/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox', { name: /Offer home delivery/ }))
    fireEvent.change(fee, { target: { value: '12,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(await screen.findByText('Delivery settings saved.')).toBeInTheDocument()
    await waitFor(() => expect(fee).toHaveValue('12.50'))
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ enabled: true, fixedFee: '12.5' })
  })
})
