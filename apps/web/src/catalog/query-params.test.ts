import { parseProductQuery, updateQueryParams } from './query-params'

const params = (init: Record<string, string>) => new URLSearchParams(init)
const UUID = '0193f6a0-1234-7abc-8def-0123456789ab'

describe('parseProductQuery', () => {
  it('reads valid filters from the URL', () => {
    expect(
      parseProductQuery(
        params({ q: ' drill ', categoryId: UUID, minPrice: '10', maxPrice: '99.5', sort: 'price_asc', page: '3' }),
      ),
    ).toEqual({ q: 'drill', categoryId: UUID, minPrice: '10', maxPrice: '99.5', sort: 'price_asc', page: 3 })
  })

  it('drops invalid values instead of sending them to the API', () => {
    expect(
      parseProductQuery(
        params({ categoryId: 'abc', minPrice: '-1', maxPrice: '1e5', sort: 'random', page: '0' }),
      ),
    ).toEqual({})
  })

  it('drops a maximum price below the minimum', () => {
    expect(parseProductQuery(params({ minPrice: '50', maxPrice: '20' }))).toEqual({ minPrice: '50' })
  })

  it('only reads status when allowed (admin views)', () => {
    expect(parseProductQuery(params({ status: 'INACTIVE' }))).toEqual({})
    expect(parseProductQuery(params({ status: 'INACTIVE' }), { allowStatus: true })).toEqual({
      status: 'INACTIVE',
    })
  })
})

describe('updateQueryParams', () => {
  it('sets and removes values and resets to page 1 on filter changes', () => {
    const next = updateQueryParams(params({ q: 'saw', page: '4' }), { q: '', categoryId: UUID })
    expect(next.toString()).toBe(`categoryId=${UUID}`)
  })

  it('keeps other filters when changing page', () => {
    const next = updateQueryParams(params({ q: 'saw' }), { page: 2 })
    expect(next.toString()).toBe('q=saw&page=2')
  })
})
