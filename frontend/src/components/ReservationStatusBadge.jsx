import { RESERVATION_STATUSES } from '@/lib/reservations'

export default function ReservationStatusBadge({ status }) {
  const { label, className } = RESERVATION_STATUSES[status] ?? { label: status, className: '' }
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>
}
