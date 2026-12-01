/** Mirrors the API upload rules (the server re-checks file content). */
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024
export const MAX_IMAGES_PER_PRODUCT = 10

export interface ImageSelection {
  accepted: File[]
  errors: string[]
}

/** Splits picked files into acceptable ones and readable reasons for the rest. */
export function validateImageFiles(files: File[], alreadyUsed: number): ImageSelection {
  const accepted: File[] = []
  const errors: string[] = []
  let slots = MAX_IMAGES_PER_PRODUCT - alreadyUsed

  for (const file of files) {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      errors.push(`${file.name}: only JPEG, PNG and WebP images are allowed`)
    } else if (file.size > MAX_IMAGE_SIZE) {
      errors.push(`${file.name}: larger than 5 MB`)
    } else if (slots <= 0) {
      errors.push(`${file.name}: a product can have at most ${MAX_IMAGES_PER_PRODUCT} images`)
    } else {
      accepted.push(file)
      slots--
    }
  }
  return { accepted, errors }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
