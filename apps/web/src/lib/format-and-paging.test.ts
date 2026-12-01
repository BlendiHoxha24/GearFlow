import { validateCategoryForm } from '../admin/category-form'
import { toQueryString } from './api'
import { pluralize } from './format'
import { pageWindow } from './pagination'

describe('pageWindow', () => {
  it('shows every page when there are few', () => {
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('collapses distant pages into gaps', () => {
    expect(pageWindow(6, 12)).toEqual([1, null, 5, 6, 7, null, 12])
    expect(pageWindow(1, 12)).toEqual([1, 2, null, 12])
  })
})

describe('toQueryString', () => {
  it('skips empty values and encodes the rest', () => {
    expect(toQueryString({ q: 'canon r5', page: 2, categoryId: undefined, status: '' })).toBe(
      '?q=canon+r5&page=2',
    )
    expect(toQueryString({})).toBe('')
  })
})

describe('pluralize', () => {
  it('picks singular or plural', () => {
    expect(pluralize(1, 'product')).toBe('1 product')
    expect(pluralize(3, 'product')).toBe('3 products')
  })
})

describe('validateCategoryForm', () => {
  const valid = { name: 'Cameras', slug: '', description: '', sortOrder: '0' }

  it('accepts a valid category', () => {
    expect(validateCategoryForm(valid)).toEqual({})
  })

  it('reports invalid fields', () => {
    expect(validateCategoryForm({ name: ' ', slug: 'Not OK', description: '', sortOrder: '-1' })).toEqual({
      name: 'Name is required',
      slug: 'Use lowercase letters, numbers and single hyphens',
      sortOrder: 'Enter a whole number from 0 to 10,000',
    })
  })
})
