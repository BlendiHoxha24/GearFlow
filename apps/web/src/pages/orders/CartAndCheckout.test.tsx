import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { addToCart, clearCart, getCart, setCartPeriod } from '../../cart/cart-store'
import { json, mockFetch } from '../../test/fetch-mock'
import { CAMERA_ID, orderFixture, period, quoteFixture } from '../../test/order-fixtures'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { CartPage } from './CartPage'
import { CheckoutPage } from './CheckoutPage'

// Leaflet needs a real browser layout; a stand-in shows where the pin is.
vi.mock('../../orders/components/DeliveryMap', () => {
  const Map = ({ position, readOnly }: { position: { latitude: number; longitude: number } | null; readOnly?: boolean }) => (
    <div data-testid={readOnly ? 'map-preview' : 'map'}>
      {position ? `pin ${position.latitude},${position.longitude}` : 'no pin'}
    </div>
  )
  return { default: Map, DeliveryMap: Map }
})

const signedIn = createAuthValue({ status: 'authenticated', user: testUser })
const signedOut = createAuthValue({ status: 'unauthenticated', user: null } as never)
const camera = { productId: CAMERA_ID, name: 'Canon EOS R5', slug: 'canon-eos-r5', image: null, stock: 3 }

function fillCart(quantity = 2) {
  addToCart(camera, quantity)
  const { startDate, endDate } = period()
  setCartPeriod(startDate, endDate)
}

const bodyOf = (fetchMock: ReturnType<typeof mockFetch>, path: string, index = 0) => {
  const calls = fetchMock.mock.calls.filter(([url, init]) => String(url).endsWith(path) && init?.method === 'POST')
  return JSON.parse(String(calls[index]?.[1]?.body))
}

afterEach(() => {
  cleanup()
  clearCart()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('CartPage', () => {
  const renderCart = (auth = signedIn) =>
    renderWithAuth(
      [
        { path: '/cart', element: <CartPage /> },
        { path: '/checkout', element: <p>Checkout page</p> },
        { path: '/login', element: <p>Login page</p> },
      ],
      auth,
      ['/cart'],
    )

  it('shows an empty state when the cart is empty', () => {
    renderCart()
    expect(screen.getByText('Your delivery cart is empty')).toBeInTheDocument()
  })

  it('prices the cart on the server, sending only products, quantities and dates', async () => {
    fillCart()
    const fetchMock = mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCart()

    expect(await screen.findByText('€549.00')).toBeInTheDocument()
    expect(screen.getByText('€534.00', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('€15.00')).toBeInTheDocument()
    const { startDate, endDate } = period()
    expect(bodyOf(fetchMock, '/orders/quote')).toEqual({ items: [{ productId: CAMERA_ID, quantity: 2 }], startDate, endDate })
  })

  it('changes quantities and asks for a new quote', async () => {
    fillCart(1)
    const fetchMock = mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCart()
    await screen.findByText('€549.00')

    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of Canon EOS R5' }))

    expect(getCart().items[0].quantity).toBe(2)
    await waitFor(() => expect(bodyOf(fetchMock, '/orders/quote', 1).items).toEqual([{ productId: CAMERA_ID, quantity: 2 }]))
  })

  it('removes products', async () => {
    fillCart()
    mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCart()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText('Your delivery cart is empty')).toBeInTheDocument()
  })

  it('explains unavailable items and blocks checkout', async () => {
    fillCart()
    const item = { ...quoteFixture().items[0], problem: 'FULLY_BOOKED' as const, message: 'Canon EOS R5 is fully booked for the selected dates.' }
    mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture({ items: [item], canOrder: false })) })
    renderCart()

    expect(await screen.findByText('Canon EOS R5 is fully booked for the selected dates.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue to checkout' })).toBeDisabled()
  })

  it('says when delivery is switched off', async () => {
    fillCart()
    mockFetch({
      'POST /api/v1/orders/quote': () =>
        json(200, quoteFixture({ canOrder: false, delivery: { enabled: false, pricingMode: 'FIXED' } })),
    })
    renderCart()
    expect(await screen.findByText(/Home delivery isn’t available at the moment/)).toBeInTheDocument()
  })

  it('asks visitors to sign in before checkout', async () => {
    fillCart()
    mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCart(signedOut)
    const button = await screen.findByRole('button', { name: 'Sign in to check out' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    expect(await screen.findByText('Login page')).toBeInTheDocument()
  })
})

describe('CheckoutPage', () => {
  const renderCheckout = () =>
    renderWithAuth(
      [
        { path: '/checkout', element: <CheckoutPage /> },
        { path: '/orders/:id', element: <p>Order page</p> },
      ],
      signedIn,
      ['/checkout'],
    )

  const fillAddress = () => {
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+49 30 1234567' } })
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Berlin' } })
    fireEvent.change(screen.getByLabelText('Street'), { target: { value: 'Unter den Linden' } })
    fireEvent.change(screen.getByLabelText('House / building number'), { target: { value: '12a' } })
  }

  /** The button is disabled while the quote (re)loads, e.g. right after a 409. */
  const placeOrderButton = async () => {
    const button = await screen.findByRole('button', { name: 'Place order · €549.00' })
    await waitFor(() => expect(button).toBeEnabled())
    return button
  }

  it('prefills the name and validates the address before sending anything', async () => {
    fillCart()
    const fetchMock = mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCheckout()

    expect(screen.getByLabelText('First name')).toHaveValue('Ada')
    expect(screen.getByLabelText('Last name')).toHaveValue('Lovelace')
    fireEvent.click(await placeOrderButton())

    expect(await screen.findByText('Phone number is required')).toBeInTheDocument()
    expect(screen.getByText('City is required')).toBeInTheDocument()
    expect(screen.getByText('House number is required')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone number')).toHaveFocus()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api/v1/orders'))).toBe(false)
  })

  it('places the order without sending any prices, then confirms and clears the cart', async () => {
    fillCart()
    const fetchMock = mockFetch({
      'POST /api/v1/orders/quote': () => json(200, quoteFixture()),
      'POST /api/v1/orders': () => json(201, orderFixture()),
    })
    renderCheckout()
    fillAddress()
    fireEvent.change(screen.getByLabelText('Delivery instructions (optional)'), { target: { value: ' Ring twice ' } })

    fireEvent.click(await placeOrderButton())

    expect(await screen.findByText('Order page')).toBeInTheDocument()
    const body = bodyOf(fetchMock, '/api/v1/orders')
    const { startDate, endDate } = period()
    expect(body).toEqual({
      idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      items: [{ productId: CAMERA_ID, quantity: 2 }],
      startDate,
      endDate,
      delivery: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: '+49 30 1234567',
        city: 'Berlin',
        street: 'Unter den Linden',
        houseNumber: '12a',
        apartment: null,
        instructions: 'Ring twice',
        latitude: null,
        longitude: null,
      },
    })
    expect(getCart().items).toEqual([])
  })

  it('reuses the same idempotency key when the customer retries', async () => {
    fillCart()
    let attempts = 0
    const fetchMock = mockFetch({
      'POST /api/v1/orders/quote': () => json(200, quoteFixture()),
      'POST /api/v1/orders': () => {
        attempts++
        if (attempts === 1) throw new TypeError('Failed to fetch')
        return json(201, orderFixture())
      },
    })
    renderCheckout()
    fillAddress()

    fireEvent.click(await placeOrderButton())
    expect(await screen.findByText(/could not reach GearFlow/)).toBeInTheDocument()
    fireEvent.click(await placeOrderButton())
    await screen.findByText('Order page')

    expect(bodyOf(fetchMock, '/api/v1/orders', 1).idempotencyKey).toBe(bodyOf(fetchMock, '/api/v1/orders', 0).idempotencyKey)
  })

  it('shows availability conflicts and server field errors', async () => {
    fillCart()
    let response = json(409, {
      statusCode: 409,
      message: 'Some products are not available for the selected dates.',
      errors: { 'items.0.quantity': ['Only 1 unit of Canon EOS R5 is available for the selected dates.'] },
    })
    mockFetch({
      'POST /api/v1/orders/quote': () => json(200, quoteFixture()),
      'POST /api/v1/orders': () => response,
    })
    renderCheckout()
    fillAddress()

    fireEvent.click(await placeOrderButton())
    expect(await screen.findByText('Some products are not available for the selected dates.')).toBeInTheDocument()

    response = json(400, { statusCode: 400, message: 'Validation failed', errors: { 'delivery.phone': ['This number is not reachable'] } })
    fireEvent.click(await placeOrderButton())
    expect(await screen.findByText('This number is not reachable')).toBeInTheDocument()
  })

  it('uses the browser location only when asked, and sends the pin with the order', async () => {
    fillCart()
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({ coords: { latitude: 52.5170371234, longitude: 13.3888609 } } as GeolocationPosition),
    )
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
    const fetchMock = mockFetch({
      'POST /api/v1/orders/quote': () => json(200, quoteFixture()),
      'POST /api/v1/orders': () => json(201, orderFixture()),
    })
    renderCheckout()

    expect(getCurrentPosition).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByTestId('map')).toHaveTextContent('pin 52.5170371234,13.3888609')
    expect(await screen.findByTestId('map-preview')).toBeInTheDocument()

    fillAddress()
    fireEvent.click(await placeOrderButton())
    await screen.findByText('Order page')
    expect(bodyOf(fetchMock, '/api/v1/orders').delivery).toMatchObject({ latitude: 52.517037, longitude: 13.388861 })
  })

  it('explains when location access is denied, keeping manual entry available', async () => {
    fillCart()
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) =>
      fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    )
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
    mockFetch({ 'POST /api/v1/orders/quote': () => json(200, quoteFixture()) })
    renderCheckout()

    fireEvent.click(screen.getByRole('button', { name: 'Use my current location' }))
    expect(await screen.findByText(/Location access was not allowed/)).toBeInTheDocument()
    expect(screen.getByLabelText('Street')).toBeEnabled()
  })

  it('searches for an address on request and fills in the form and pin', async () => {
    fillCart()
    const fetchMock = mockFetch({
      'POST /api/v1/orders/quote': () => json(200, quoteFixture()),
      'GET /api/v1/geocoding/search': () =>
        json(200, {
          items: [
            {
              label: '12, Unter den Linden, Berlin',
              latitude: 52.517,
              longitude: 13.389,
              address: { street: 'Unter den Linden', houseNumber: '12', city: 'Berlin', postcode: '10117', countryCode: 'DE' },
            },
          ],
        }),
    })
    renderCheckout()

    const search = screen.getByRole('searchbox', { name: 'Search for an address' })
    fireEvent.change(search, { target: { value: 'Unter den Linden 12' } })
    // Typing alone never queries the geocoder (provider usage policy).
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/geocoding/'))).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    const results = await screen.findByRole('list', { name: 'Address results' })
    fireEvent.click(within(results).getByRole('button', { name: '12, Unter den Linden, Berlin' }))

    expect(screen.getByLabelText('Street')).toHaveValue('Unter den Linden')
    expect(screen.getByLabelText('House / building number')).toHaveValue('12')
    expect(screen.getByLabelText('City')).toHaveValue('Berlin')
    expect(await screen.findByTestId('map')).toHaveTextContent('pin 52.517,13.389')
  })

  it('sends people with an empty cart back to the catalogue', () => {
    renderCheckout()
    expect(screen.getByText('Your delivery cart is empty')).toBeInTheDocument()
  })
})
