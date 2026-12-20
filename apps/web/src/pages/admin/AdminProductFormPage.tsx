import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ImageManager, type PendingImage } from '../../admin/components/ImageManager'
import { validateImageFiles } from '../../admin/image-files'
import {
  emptyProductForm,
  formToProductInput,
  productToForm,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormField,
  type ProductFormValues,
} from '../../admin/product-form'
import {
  createProduct,
  deleteProductImage,
  getProduct,
  listCategories,
  setPrimaryProductImage,
  updateProduct,
  uploadProductImages,
} from '../../catalog/catalog-api'
import type { Category, Product, ProductImage } from '../../catalog/types'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { SelectField, TextAreaField } from '../../components/ui/FormControls'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { TextField } from '../../components/ui/TextField'
import { useApiQuery } from '../../hooks/useApiQuery'
import { ApiError } from '../../lib/api'
import { focusFirstInvalid } from '../../lib/focus'

export function AdminProductFormPage() {
  const { id } = useParams()
  const categories = useApiQuery('admin-categories', (signal) => listCategories(signal))
  const product = useApiQuery(id ? `admin-product:${id}` : 'admin-product:new', (signal) =>
    id ? getProduct(id, signal) : Promise.resolve(null),
  )

  const error = categories.error ?? product.error
  const loading = categories.loading || product.loading || !categories.data

  return (
    <div>
      <Link to="/admin/products" className="text-sm text-navy-500 hover:text-navy-900">
        ← All products
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-navy-900">
        {id ? 'Edit product' : 'New product'}
      </h1>

      <div className="mt-8">
        {error ? (
          error.status === 404 ? (
            <EmptyState
              title="Product not found"
              description="It may have been deleted."
              action={<Link to="/admin/products" className="text-sm font-semibold text-forest-700">Back to products</Link>}
            />
          ) : (
            <ErrorState
              message={error.message}
              onRetry={() => {
                categories.reload()
                product.reload()
              }}
            />
          )
        ) : loading ? (
          <FormSkeleton />
        ) : categories.data!.length === 0 ? (
          <EmptyState
            title="Create a category first"
            description="Every product belongs to a category."
            action={
              <Link to="/admin/categories" className="text-sm font-semibold text-forest-700 hover:text-forest-600">
                Manage categories
              </Link>
            }
          />
        ) : (
          <ProductForm
            key={product.data?.id ?? 'new'}
            product={product.data ?? undefined}
            categories={categories.data!}
          />
        )}
      </div>
    </div>
  )
}

let pendingCounter = 0

function ProductForm({ product, categories }: { product?: Product; categories: Category[] }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isEdit = Boolean(product)

  const [values, setValues] = useState<ProductFormValues>(
    product ? productToForm(product) : emptyProductForm,
  )
  const [errors, setErrors] = useState<ProductFormErrors>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string | undefined>(
    (location.state as { notice?: string } | null)?.notice,
  )
  const [saving, setSaving] = useState(false)

  const [images, setImages] = useState<ProductImage[]>(product?.images ?? [])
  const [pending, setPending] = useState<PendingImage[]>([])
  const [imageErrors, setImageErrors] = useState<string[]>([])
  const [busyImageId, setBusyImageId] = useState<string>()
  const [imageToRemove, setImageToRemove] = useState<string>()

  // Release local preview URLs when the form unmounts.
  const pendingRef = useRef(pending)
  useEffect(() => {
    pendingRef.current = pending
  }, [pending])
  useEffect(() => () => pendingRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl)), [])

  const field = (name: ProductFormField) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: { target: { value: string } }) => {
      const value = e.target.value
      setValues((v) => ({ ...v, [name]: value }))
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }))
    },
  })

  function removePending(id: string) {
    setPending((list) => {
      const item = list.find((p) => p.id === id)
      if (item) URL.revokeObjectURL(item.previewUrl)
      return list.filter((p) => p.id !== id)
    })
  }

  async function uploadNow(productId: string, items: PendingImage[]) {
    setPending((list) => [...list, ...items.map((p) => ({ ...p, uploading: true }))])
    try {
      setImages(await uploadProductImages(productId, items.map((p) => p.file)))
    } catch (error) {
      setImageErrors([error instanceof ApiError ? describeApiError(error) : 'Upload failed'])
    } finally {
      items.forEach((p) => removePending(p.id))
    }
  }

  function addFiles(files: File[]) {
    const { accepted, errors: rejected } = validateImageFiles(files, images.length + pending.length)
    setImageErrors(rejected)
    if (accepted.length === 0) return
    const items = accepted.map((file) => ({
      id: `pending-${++pendingCounter}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    if (product) void uploadNow(product.id, items)
    else setPending((list) => [...list, ...items])
  }

  async function imageAction(imageId: string, action: () => Promise<ProductImage[]>) {
    setBusyImageId(imageId)
    setImageErrors([])
    try {
      setImages(await action())
    } catch (error) {
      setImageErrors([error instanceof ApiError ? error.message : 'Something went wrong'])
    } finally {
      setBusyImageId(undefined)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const nextErrors = validateProductForm(values)
    setErrors(nextErrors)
    setFormError(undefined)
    setNotice(undefined)
    if (Object.values(nextErrors).some(Boolean)) {
      setFormError('Please correct the highlighted fields.')
      focusFirstInvalid(event.currentTarget)
      return
    }

    setSaving(true)
    try {
      const input = formToProductInput(values)
      if (product) {
        const saved = await updateProduct(product.id, input)
        setValues(productToForm(saved))
        setNotice('Changes saved.')
        setSaving(false)
        return
      }

      const created = await createProduct(input)
      let createdNotice = 'Product created.'
      if (pending.length > 0) {
        try {
          await uploadProductImages(created.id, pending.map((p) => p.file))
        } catch (error) {
          createdNotice = `Product created, but the photos could not be uploaded: ${
            error instanceof ApiError ? describeApiError(error) : 'upload failed'
          } You can add them below.`
        }
      }
      navigate(`/admin/products/${created.id}/edit`, { replace: true, state: { notice: createdNotice } })
    } catch (error) {
      setSaving(false)
      if (!(error instanceof ApiError)) {
        setFormError('Something went wrong. Please try again.')
        return
      }
      const serverErrors: ProductFormErrors = {}
      for (const [key, messages] of Object.entries(error.fieldErrors)) {
        if (key in values) serverErrors[key as ProductFormField] = messages[0]
      }
      setErrors(serverErrors)
      setFormError(
        error.message === 'Validation failed' ? 'Please correct the highlighted fields.' : error.message,
      )
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-8">
        {notice && <Alert tone={notice.includes('could not') ? 'error' : 'success'}>{notice}</Alert>}
        {formError && <Alert>{formError}</Alert>}

        <Section title="Details">
          <TextField label="Name" required maxLength={200} {...field('name')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Brand" maxLength={120} placeholder="e.g. Canon" {...field('brand')} />
            <TextField label="Model" maxLength={120} placeholder="e.g. EOS R5" {...field('model')} />
          </div>
          <SelectField label="Category" required {...field('categoryId')}>
            <option value="">Select a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <TextAreaField label="Description" rows={6} maxLength={10_000} {...field('description')} />
        </Section>

        <Section title="Pricing & stock" description="Prices are in EUR, per unit.">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField label="Daily rate (€)" inputMode="decimal" placeholder="49.90" {...field('dailyRate')} />
            <TextField label="Deposit (€)" inputMode="decimal" placeholder="0" {...field('depositAmount')} />
            <TextField label="Units" type="number" min={1} max={10_000} step={1} {...field('quantity')} />
          </div>
        </Section>

        <Section title="Photos">
          <ImageManager
            existing={images}
            pending={pending}
            onAddFiles={addFiles}
            onRemovePending={removePending}
            onRemoveExisting={product ? setImageToRemove : undefined}
            onMakePrimary={
              product ? (imageId) => void imageAction(imageId, () => setPrimaryProductImage(product.id, imageId)) : undefined
            }
            busyImageId={busyImageId}
            disabled={saving}
            pendingHint={isEdit ? 'New photos upload immediately.' : 'Photos upload when you create the product.'}
          />
          <ConfirmDialog
            open={imageToRemove !== undefined}
            title="Delete this photo?"
            description="It is removed from the product right away. This can’t be undone."
            confirmLabel="Delete photo"
            busy={busyImageId !== undefined}
            onConfirm={() => {
              if (!product || !imageToRemove) return
              void imageAction(imageToRemove, () => deleteProductImage(product.id, imageToRemove)).then(() =>
                setImageToRemove(undefined),
              )
            }}
            onClose={() => setImageToRemove(undefined)}
          />
          {imageErrors.length > 0 && (
            <Alert>
              <ul className="space-y-0.5">
                {imageErrors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </Alert>
          )}
        </Section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <Section title="Visibility">
          <SelectField label="Status" {...field('status')}>
            <option value="ACTIVE">Active: visible in the catalogue</option>
            <option value="INACTIVE">Inactive: hidden from customers</option>
          </SelectField>
        </Section>
        <Section title="Identifiers">
          <TextField label="SKU" maxLength={64} placeholder="Optional" {...field('sku')} />
          <TextField
            label="URL slug"
            maxLength={140}
            placeholder={isEdit ? '' : 'Generated from the name'}
            hint="Lowercase letters, numbers and hyphens."
            {...field('slug')}
          />
        </Section>
        <div className="flex flex-col gap-3">
          <Button type="submit" loading={saving} loadingText={isEdit ? 'Saving…' : 'Creating…'}>
            {isEdit ? 'Save changes' : 'Create product'}
          </Button>
          {product && (
            <Link
              to={`/equipment/${product.id}`}
              className="text-center text-sm font-medium text-navy-600 hover:text-navy-900"
            >
              View public page
            </Link>
          )}
        </div>
      </aside>
    </form>
  )
}

function describeApiError(error: ApiError): string {
  const details = Object.values(error.fieldErrors).flat()
  return details.length ? details.join(' ') : error.message
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_1px_2px_rgba(11,26,44,0.04)]">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-navy-500">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

function FormSkeleton() {
  return (
    <div role="status" aria-label="Loading form" className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Skeleton className="h-96 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  )
}
