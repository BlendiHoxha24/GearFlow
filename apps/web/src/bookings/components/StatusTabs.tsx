import { SegmentedFilter } from '../../components/ui/SegmentedFilter'
import { BOOKING_STATUSES, STATUS_LABELS } from '../status'
import type { BookingStatus } from '../types'

const options = BOOKING_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] }))

/** Booking status filter. */
export function StatusTabs({
  value,
  onChange,
}: {
  value?: BookingStatus
  onChange: (status: BookingStatus | undefined) => void
}) {
  return <SegmentedFilter label="Filter by status" options={options} value={value} onChange={onChange} />
}
