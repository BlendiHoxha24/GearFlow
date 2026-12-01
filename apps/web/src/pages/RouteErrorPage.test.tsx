import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { RouteErrorPage } from './RouteErrorPage'

function renderThrowing(error: unknown) {
  const Boom = () => {
    throw error
  }
  const router = createMemoryRouter([{ path: '/', element: <Boom />, errorElement: <RouteErrorPage /> }])
  render(<RouterProvider router={router} />)
}

describe('RouteErrorPage', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined))
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('shows a friendly message without technical details', () => {
    renderThrowing(new Error('Cannot read properties of undefined (reading "id")'))

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.queryByText(/reading "id"/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it('asks to reload when a code-split page failed to download after a deployment', () => {
    renderThrowing(new TypeError('Failed to fetch dynamically imported module: /assets/DashboardPage-abc.js'))

    expect(screen.getByRole('heading', { name: 'GearFlow was updated' })).toBeInTheDocument()
  })
})
