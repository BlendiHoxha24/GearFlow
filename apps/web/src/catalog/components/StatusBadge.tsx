import type { ProductStatus } from '../types'

export function StatusBadge({ status }: { status: ProductStatus }) {
  const active = status === 'ACTIVE'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        active ? 'bg-forest-50 text-forest-700' : 'bg-navy-50 text-navy-500'
      }`}
    >
      <span className={`size-1.5 rounded-full ${active ? 'bg-forest-500' : 'bg-navy-300'}`} />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
