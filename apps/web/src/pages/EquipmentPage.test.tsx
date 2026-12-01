import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Product } from '../catalog/types'
import { json, mockFetch } from '../test/fetch-mock'
import { createAuthValue, renderWithAuth } from '../test/render-with-auth'
import { EquipmentPage } from './EquipmentPage'

const category = { id: '0193f6a0-1234-7abc-8def-0123456789ab', name: 'Cameras', slug: 'cameras' }

const product: Product = {
  id: '0193f6a0-0000-7000-8000-000000000001',
  name: 'Canon EOS R5',
  slug: 'canon-eos-r5',
  sku: null,
  brand: 'Canon',
  model: 'EOS R5',
  description: null,
  dailyRate: '89.90',
  depositAmount: '500.00',
  currency: 'EUR',
  quantity: 2,
  status: 'ACTIVE',
  category,
  images: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

const page = (items: Product[]) => ({
  items,
  meta: { page: 1, pageSize: 12, total: items.length, totalPages: items.length ? 1 : 0 },
})

const categoriesRoute = () =>
  json(200, [{ ...category, description: null, sortOrder: 0, productCount: 1, createdAt: '', updatedAt: '' }])

function renderPage(path = '/equipment') {
  return renderWithAuth(
    [
      { path: '/equipment', element: <EquipmentPage /> },
      { path: '/equipment/:id', element: <p>Details page</p> },
    ],
    createAuthValue({ status: 'unauthenticated', user: null }),
    [path],
  )
}

describe('EquipmentPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('lists products from the API with formatted prices', async () => {
    mockFetch({
      'GET /api/v1/products': () => json(200, page([product])),
      'GET /api/v1/categories': categoriesRoute,
    })
    renderPage()

    expect(await screen.findByText('Canon EOS R5')).toBeInTheDocument()
    expect(screen.getByText(/89\.90/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Canon EOS R5/ })).toHaveAttribute(
      'href',
      `/equipment/${product.id}`,
    )
  })

  it('passes URL filters to the API', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/products': () => json(200, page([])),
      'GET /api/v1/categories': categoriesRoute,
    })
    renderPage('/equipment?q=canon&sort=price_asc&page=2&minPrice=10')

    await screen.findByText('No equipment matches your filters')
    const productCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/products'))
    const url = new URL(String(productCall![0]), 'http://localhost')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'canon',
      sort: 'price_asc',
      page: '2',
      minPrice: '10',
      pageSize: '12',
    })
  })

  it('searches as the user types (debounced)', async () => {
    const fetchMock = mockFetch({
      'GET /api/v1/products': (url) =>
        json(200, page(url.searchParams.get('q') === 'r5' ? [product] : [])),
      'GET /api/v1/categories': categoriesRoute,
    })
    renderPage()
    await screen.findByText('No equipment yet')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search equipment' }), 'r5')

    expect(await screen.findByText('Canon EOS R5')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('q=r5'))).toBe(true),
    )
  })

  it('shows an error with a retry button when the API fails', async () => {
    let fail = true
    mockFetch({
      'GET /api/v1/products': () =>
        fail ? json(503, { message: 'The service is temporarily unavailable.' }) : json(200, page([product])),
      'GET /api/v1/categories': categoriesRoute,
    })
    renderPage()

    expect(await screen.findByText('The service is temporarily unavailable.')).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Canon EOS R5')).toBeInTheDocument()
  })
})
