import { cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { addDays, localToday } from '../bookings/estimate'
import { clearCart, getCart, setCartPeriod } from '../cart/cart-store'
import { json, mockFetch } from '../test/fetch-mock'
import { productFixture } from '../test/fixtures'
import { createAuthValue, renderWithAuth } from '../test/render-with-auth'
import { ProductDetailsPage } from './ProductDetailsPage'

const start = addDays(localToday(), 10)
const end = addDays(start, 2)
const path = `/equipment/${productFixture.id}`

function LoginProbe() {
  return <p>from {(useLocation().state as { from: string }).from}</p>
}

async function renderProduct(entry = path) {
  mockFetch({
    [`GET /api/v1/products/${productFixture.id}`]: () => json(200, productFixture),
    'GET /api/v1/bookings/availability': () =>
      json(200, { productId: productFixture.id, startDate: start, endDate: end, days: 3, stock: 3, available: 3 }),
  })
  renderWithAuth(
    [
      { path: '/equipment/:id', element: <ProductDetailsPage /> },
      { path: '/login', element: <LoginProbe /> },
    ],
    createAuthValue({ status: 'unauthenticated', user: null }),
    [entry],
  )
  await screen.findByLabelText('Start date')
}

function chooseDates() {
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: end } })
}

describe('Dates chosen on the product page', () => {
  afterEach(() => {
    cleanup()
    clearCart()
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('are kept while the visitor signs in to book', async () => {
    await renderProduct()
    chooseDates()
    await userEvent.selectOptions(screen.getByLabelText('Quantity'), '2')
    await userEvent.click(screen.getByRole('link', { name: 'Sign in to book' }))
    expect(screen.getByText(`from ${path}?start=${start}&end=${end}&quantity=2`)).toBeInTheDocument()
  })

  it('are filled in again on the way back, ignoring values that make no sense', async () => {
    await renderProduct(`${path}?start=${start}&end=${end}&quantity=999`)
    expect(screen.getByLabelText('Start date')).toHaveValue(start)
    expect(screen.getByLabelText('End date')).toHaveValue(end)
    expect(screen.getByLabelText('Quantity')).toHaveValue('1')
  })

  it('become the rental period of a delivery cart without dates', async () => {
    await renderProduct()
    chooseDates()
    await userEvent.click(screen.getByRole('button', { name: 'Add to delivery cart' }))
    expect(getCart()).toMatchObject({ startDate: start, endDate: end })
  })

  it('never replace the period already set in the cart', async () => {
    const other = addDays(start, 30)
    setCartPeriod(other, other)
    await renderProduct()
    chooseDates()
    await userEvent.click(screen.getByRole('button', { name: 'Add to delivery cart' }))
    expect(getCart()).toMatchObject({ startDate: other, endDate: other })
  })
})
