import { useId, useRef, useState, type DragEvent } from 'react'
import type { ProductImage as ProductImageData } from '../../catalog/types'
import { ProductImage } from '../../catalog/components/ProductImage'
import { Spinner } from '../../components/ui/Spinner'
import { formatFileSize, MAX_IMAGES_PER_PRODUCT } from '../image-files'

export interface PendingImage {
  id: string
  file: File
  previewUrl: string
  uploading?: boolean
}

interface ImageManagerProps {
  existing: ProductImageData[]
  pending: PendingImage[]
  onAddFiles: (files: File[]) => void
  onRemovePending: (id: string) => void
  onRemoveExisting?: (id: string) => void
  onMakePrimary?: (id: string) => void
  /** ID of an existing image with an action in progress. */
  busyImageId?: string
  disabled?: boolean
  pendingHint?: string
}

/** Image grid with drag & drop / file picker, local previews and cover selection. */
export function ImageManager({
  existing,
  pending,
  onAddFiles,
  onRemovePending,
  onRemoveExisting,
  onMakePrimary,
  busyImageId,
  disabled = false,
  pendingHint,
}: ImageManagerProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const total = existing.length + pending.length
  const full = total >= MAX_IMAGES_PER_PRODUCT

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    if (disabled || full) return
    onAddFiles([...event.dataTransfer.files])
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {existing.map((image, index) => (
          <figure
            key={image.id}
            className="group relative aspect-square overflow-hidden rounded-xl border border-navy-100 bg-sand-100"
          >
            <ProductImage image={image} alt={image.altText ?? 'Product photo'} className="size-full" />
            {index === 0 && (
              <span className="absolute top-2 left-2 rounded-full bg-navy-900/85 px-2 py-0.5 text-[11px] font-medium text-sand-50">
                Cover
              </span>
            )}
            {busyImageId === image.id && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Spinner className="size-5 text-navy-700" />
              </div>
            )}
            <figcaption className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-navy-950/70 to-transparent p-2 opacity-100 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
              {index > 0 && onMakePrimary && (
                <button
                  type="button"
                  onClick={() => onMakePrimary(image.id)}
                  disabled={disabled || Boolean(busyImageId)}
                  className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-medium text-navy-800 hover:bg-white disabled:opacity-50"
                >
                  Make cover
                </button>
              )}
              {onRemoveExisting && (
                <button
                  type="button"
                  onClick={() => onRemoveExisting(image.id)}
                  disabled={disabled || Boolean(busyImageId)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-white disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </figcaption>
          </figure>
        ))}

        {pending.map((image) => (
          <figure
            key={image.id}
            className="relative aspect-square overflow-hidden rounded-xl border border-dashed border-forest-300 bg-sand-100"
          >
            <img src={image.previewUrl} alt={`Preview of ${image.file.name}`} className="size-full object-cover" />
            <span className="absolute top-2 left-2 rounded-full bg-forest-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
              {image.uploading ? 'Uploading…' : 'New'}
            </span>
            {image.uploading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50">
                <Spinner className="size-5 text-navy-700" />
              </div>
            ) : (
              <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-navy-950/70 to-transparent p-2">
                <span className="truncate text-[11px] text-white/90">{formatFileSize(image.file.size)}</span>
                <button
                  type="button"
                  onClick={() => onRemovePending(image.id)}
                  disabled={disabled}
                  aria-label={`Remove ${image.file.name}`}
                  className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-white"
                >
                  Remove
                </button>
              </figcaption>
            )}
          </figure>
        ))}

        {!full && (
          <label
            htmlFor={inputId}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition focus-within:outline-2 focus-within:outline-forest-500 ${
              dragging ? 'border-forest-500 bg-forest-50' : 'border-navy-200 bg-white hover:border-navy-300 hover:bg-sand-50'
            } ${disabled ? 'pointer-events-none opacity-50' : ''}`}
          >
            <svg viewBox="0 0 24 24" className="size-6 text-navy-400" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <span className="px-2 text-xs font-medium text-navy-600">Add photos</span>
            <input
              id={inputId}
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={disabled}
              className="sr-only"
              onChange={(e) => {
                onAddFiles([...(e.target.files ?? [])])
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>
      <p className="mt-3 text-xs text-navy-400">
        JPEG, PNG or WebP, up to 5 MB each · {total}/{MAX_IMAGES_PER_PRODUCT} photos · The first
        photo is the cover.{pendingHint ? ` ${pendingHint}` : ''}
      </p>
    </div>
  )
}
