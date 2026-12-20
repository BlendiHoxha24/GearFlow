import { render, screen } from '@testing-library/react'
import { EmptyState, ErrorState } from './States'

describe('EmptyState and ErrorState', () => {
  it('are section headings by default', () => {
    render(<EmptyState title="No bookings yet" />)
    expect(screen.getByRole('heading', { level: 2, name: 'No bookings yet' })).toBeInTheDocument()
  })

  it('give the page its main heading when they are all it shows', () => {
    render(
      <>
        <EmptyState pageTitle title="Equipment not found" />
        <ErrorState pageTitle title="Couldn’t load this item" message="Try again" />
      </>,
    )
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(2)
  })
})
