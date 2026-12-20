import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { json, mockFetch } from '../test/fetch-mock'
import { productFixture } from '../test/fixtures'
import { createAuthValue, renderWithAuth } from '../test/render-with-auth'
import { clearCache } from '../lib/query-cache'
import { EquipmentPage } from './EquipmentPage'

const page = (total: number, current = 1) => () =>
  json(200, {
    items: current <= Math.ceil(total / 12) ? [productFixture] : [],
    meta: { page: current, pageSize: 12, total, totalPages: Math.ceil(total / 12) },
  })

afterEach(() => {
  cleanup()
  clearCache()
  vi.unstubAllGlobals()
})

const renderPage = (url = '/equipment') =>
  renderWithAuth(
    [{ path: '/equipment', element: <EquipmentPage /> }],
    createAuthValue({ status: 'unauthenticated', user: null }),
    [url],
  )

describe('EquipmentPage search', () => {
  it('keeps focus and everything typed while results load', async () => {
    mockFetch({ 'GET /api/v1/products': page(1), 'GET /api/v1/categories': () => json(200, []) })
    const { router } = renderPage()
    const input = screen.getByRole('searchbox', { name: 'Search equipment' })
    await userEvent.type(input, 'canon')
    await waitFor(() => expect(router.state.location.search).toBe('?q=canon'))
    await userEvent.keyboard(' eos')
    await waitFor(() => expect(router.state.location.search).toBe('?q=canon+eos'))
    expect(screen.getByRole('searchbox', { name: 'Search equipment' })).toHaveValue('canon eos')
    expect(screen.getByRole('searchbox', { name: 'Search equipment' })).toHaveFocus()
  })

  it('follows the URL when filters are cleared or the visitor goes back', async () => {
    mockFetch({ 'GET /api/v1/products': page(1), 'GET /api/v1/categories': () => json(200, []) })
    const { router } = renderPage('/equipment?q=canon&minPrice=10')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'Minimum price per day' })).toHaveValue('')
    await act(() => router.navigate(-1))
    expect(screen.getByRole('searchbox')).toHaveValue('canon')
    expect(screen.getByRole('textbox', { name: 'Minimum price per day' })).toHaveValue('10')
  })

  it('goes to the last page when the URL points past it', async () => {
    mockFetch({
      'GET /api/v1/products': (url: URL) => page(20, Number(url.searchParams.get('page') ?? 1))(),
      'GET /api/v1/categories': () => json(200, []),
    })
    const { router } = renderPage('/equipment?page=9')
    await waitFor(() => expect(router.state.location.search).toBe('?page=2'))
    expect(await screen.findByText(productFixture.name)).toBeInTheDocument()
  })
})
