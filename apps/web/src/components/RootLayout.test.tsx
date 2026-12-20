import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from 'react-router'
import type { RouteHandle } from '../lib/page-meta'
import { createAuthValue, renderWithAuth } from '../test/render-with-auth'
import { RootLayout } from './RootLayout'

const meta = (handle: RouteHandle) => handle
const robots = () => document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content
const canonical = () => document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')

beforeEach(() => vi.stubGlobal('scrollTo', vi.fn()))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const renderLayout = () =>
  renderWithAuth(
    [
      {
        element: <RootLayout />,
        children: [
          {
            path: '/',
            handle: meta({ meta: { title: 'Catalogue', index: true } }),
            element: (
              <>
                <Link to="/private">Open</Link>
                <main>Catalogue page</main>
              </>
            ),
          },
          { path: '/private', handle: meta({ meta: { title: 'My orders' } }), element: <main>Orders page</main> },
        ],
      },
    ],
    createAuthValue({ status: 'unauthenticated', user: null }),
  )

describe('RootLayout', () => {
  it('titles each page and keeps private pages out of search engines', async () => {
    renderLayout()
    expect(document.title).toBe('Catalogue · GearFlow')
    expect(robots()).toBe('index, follow')
    expect(canonical()).not.toBeNull()

    await userEvent.click(screen.getByRole('link', { name: 'Open' }))
    await waitFor(() => expect(document.title).toBe('My orders · GearFlow'))
    expect(robots()).toBe('noindex')
    expect(canonical()).toBeNull()
  })

  it('moves focus to the content of the new page', async () => {
    renderLayout()
    await userEvent.click(screen.getByRole('link', { name: 'Open' }))
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus())
  })

  it('offers a skip link as the first keyboard stop', async () => {
    renderLayout()
    await userEvent.tab()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
