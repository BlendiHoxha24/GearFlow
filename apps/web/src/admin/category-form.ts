export type CategoryFormField = 'name' | 'slug' | 'description' | 'sortOrder'
export type CategoryFormErrors = Partial<Record<CategoryFormField, string>>

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function validateCategoryForm(values: Record<CategoryFormField, string>): CategoryFormErrors {
  const errors: CategoryFormErrors = {}
  if (!values.name.trim()) errors.name = 'Name is required'
  else if (values.name.trim().length > 120) errors.name = 'Name must be at most 120 characters'
  const slug = values.slug.trim()
  if (slug && (!SLUG.test(slug) || slug.length > 140)) {
    errors.slug = 'Use lowercase letters, numbers and single hyphens'
  }
  if (values.description.length > 2000) errors.description = 'Description must be at most 2000 characters'
  const order = Number(values.sortOrder)
  if (values.sortOrder.trim() === '' || !Number.isInteger(order) || order < 0 || order > 10_000) {
    errors.sortOrder = 'Enter a whole number from 0 to 10,000'
  }
  return errors
}
