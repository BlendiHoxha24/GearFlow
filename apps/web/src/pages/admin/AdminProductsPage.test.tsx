import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Product } from '../../catalog/types'
import { json, mockFetch } from '../../test/fetch-mock'
import { createAuthValue, renderWithAuth, testUser } from '../../test/render-with-auth'
import { AdminProductsPage } from './AdminProductsPage'

// jsdom does not implement <dialog>; provide the minimal behaviour used.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const product: Product = {
  id: '0193f6a0-0000-7000-8000-000000000001',
  name: 'Makita Drill',
  slug: 'makita-drill',
  sku: 'DRL-1',
  brand: 'Makita',
  model: 'DHP486',
  description: null,
  dailyRate: '19.00',
  depositAmount: '0.00',
  currency: 'EUR',
  quantity: 4,
  status: 'INACTIVE',
  category: { id: '0193f6a0-1234-7abc-8def-0123456789ab', name: 'Tools', slug: 'tools' },
  images: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const list = (items: Product[]) =>
  json(200, { items, meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 } })

function renderPage() {
  return renderWithAuth(
    [{ path: '/admin/products', element: <AdminProductsPage /> }],
    createAuthValue({ status: 'authenticated', user: { ...testUser, role: 'ADMIN' } }),
    ['/admin/products'],
  )
}

describe('AdminProductsPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows products in a table, including inactive ones', async () => {
    mockFetch({
      'GET /api/v1/products': () => list([product]),
      'GET /api/v1/categories': () => json(200, []),
    })
    renderPage()

    const row = (await screen.findByText('Makita Drill')).closest('tr')!
    expect(within(row).getByText('Inactive')).toBeInTheDocument()
    expect(within(row).getByText('Makita · DHP486 · DRL-1')).toBeInTheDocument()
  })

  it('explains why a product with bookings cannot be deleted', async () => {
    mockFetch({
      'GET /api/v1/products': () => list([product]),
      'GET /api/v1/categories': () => json(200, []),
      [`DELETE /api/v1/products/${product.id}`]: () =>
        json(409, {
          message: 'This product has 2 bookings and cannot be deleted. Set its status to Inactive to hide it instead.',
        }),
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete product' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('has 2 bookings and cannot be deleted')
  })

  it('removes a deleted product after reloading the list', async () => {
    let items = [product]
    mockFetch({
      'GET /api/v1/products': () => list(items),
      'GET /api/v1/categories': () => json(200, []),
      [`DELETE /api/v1/products/${product.id}`]: () => {
        items = []
        return new Response(null, { status: 204 })
      },
    })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete product' }))

    expect(await screen.findByText('No products yet')).toBeInTheDocument()
  })
})
