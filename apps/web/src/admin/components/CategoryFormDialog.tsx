import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createCategory, updateCategory } from '../../catalog/catalog-api'
import type { Category, CategoryInput } from '../../catalog/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextAreaField } from '../../components/ui/FormControls'
import { TextField } from '../../components/ui/TextField'
import { ApiError } from '../../lib/api'
import { focusFirstInvalid } from '../../lib/focus'
import {
  validateCategoryForm,
  type CategoryFormErrors as Errors,
  type CategoryFormField as Field,
} from '../category-form'

interface CategoryFormDialogProps {
  open: boolean
  /** Category to edit; undefined to create a new one. */
  category?: Category
  onClose: () => void
  onSaved: (category: Category) => void
}

export function CategoryFormDialog({ open, category, onClose, onSaved }: CategoryFormDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal?.()
    if (!open && dialog.open) dialog.close?.()
  }, [open])

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-labelledby="category-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-navy-100 bg-white p-0 shadow-2xl backdrop:bg-navy-950/40 backdrop:backdrop-blur-sm"
    >
      {open && (
        <CategoryForm key={category?.id ?? 'new'} category={category} onClose={onClose} onSaved={onSaved} />
      )}
    </dialog>
  )
}

function CategoryForm({
  category,
  onClose,
  onSaved,
}: Omit<CategoryFormDialogProps, 'open'>) {
  const [values, setValues] = useState<Record<Field, string>>({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    sortOrder: String(category?.sortOrder ?? 0),
  })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)

  const field = (name: Field) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: { target: { value: string } }) => {
      const value = e.target.value
      setValues((v) => ({ ...v, [name]: value }))
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }))
    },
  })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const nextErrors = validateCategoryForm(values)
    setErrors(nextErrors)
    setFormError(undefined)
    if (Object.values(nextErrors).some(Boolean)) {
      focusFirstInvalid(event.currentTarget)
      return
    }

    const input: CategoryInput = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      sortOrder: Number(values.sortOrder),
      ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
    }

    setSaving(true)
    try {
      const saved = category ? await updateCategory(category.id, input) : await createCategory(input)
      onSaved(saved)
    } catch (error) {
      setSaving(false)
      if (!(error instanceof ApiError)) {
        setFormError('Something went wrong. Please try again.')
        return
      }
      const serverErrors: Errors = {}
      for (const [key, messages] of Object.entries(error.fieldErrors)) {
        if (key in values) serverErrors[key as Field] = messages[0]
      }
      if (error.status === 409 && !serverErrors.slug) serverErrors.slug = error.message
      setErrors(serverErrors)
      if (error.status !== 409) {
        setFormError(error.message === 'Validation failed' ? 'Please correct the highlighted fields.' : error.message)
      }
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="p-6">
      <h2 id="category-dialog-title" className="text-lg font-semibold text-navy-900">
        {category ? 'Edit category' : 'New category'}
      </h2>
      <div className="mt-5 space-y-5">
        {formError && <Alert>{formError}</Alert>}
        <TextField label="Name" autoFocus maxLength={120} {...field('name')} />
        <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
          <TextField
            label="URL slug"
            maxLength={140}
            placeholder={category ? '' : 'Generated from the name'}
            {...field('slug')}
          />
          <TextField label="Sort order" type="number" min={0} max={10_000} step={1} {...field('sortOrder')} />
        </div>
        <TextAreaField label="Description" rows={3} maxLength={2000} {...field('description')} />
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} loadingText="Saving…">
          {category ? 'Save changes' : 'Create category'}
        </Button>
      </div>
    </form>
  )
}
