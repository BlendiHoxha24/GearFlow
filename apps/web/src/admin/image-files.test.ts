import { formatFileSize, MAX_IMAGE_SIZE, validateImageFiles } from './image-files'

const file = (name: string, type: string, size = 1000) => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('validateImageFiles', () => {
  it('accepts JPEG, PNG and WebP images', () => {
    const files = [file('a.jpg', 'image/jpeg'), file('b.png', 'image/png'), file('c.webp', 'image/webp')]
    expect(validateImageFiles(files, 0)).toEqual({ accepted: files, errors: [] })
  })

  it('rejects other types and oversized files with readable reasons', () => {
    const result = validateImageFiles(
      [file('doc.pdf', 'application/pdf'), file('huge.jpg', 'image/jpeg', MAX_IMAGE_SIZE + 1), file('x.svg', 'image/svg+xml')],
      0,
    )
    expect(result.accepted).toEqual([])
    expect(result.errors).toEqual([
      'doc.pdf: only JPEG, PNG and WebP images are allowed',
      'huge.jpg: larger than 5 MB',
      'x.svg: only JPEG, PNG and WebP images are allowed',
    ])
  })

  it('respects the 10-image limit including existing images', () => {
    const result = validateImageFiles([file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')], 9)
    expect(result.accepted).toHaveLength(1)
    expect(result.errors).toEqual(['b.jpg: a product can have at most 10 images'])
  })
})

describe('formatFileSize', () => {
  it('formats KB and MB', () => {
    expect(formatFileSize(2048)).toBe('2 KB')
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe('3.5 MB')
  })
})
