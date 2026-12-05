const DAY_MS = 24 * 60 * 60 * 1000
const CANCEL_MIN_HOURS = 48

// Libellé et couleur du badge pour chaque statut renvoyé par l'API
export const RESERVATION_STATUSES = {
  PENDING: { label: 'En attente', className: 'border-amber-500/40 bg-amber-500/10 text-amber-400' },
  CONFIRMED: { label: 'Confirmée', className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' },
  ONGOING: { label: 'En cours', className: 'border-sky-500/40 bg-sky-500/10 text-sky-400' },
  COMPLETED: { label: 'Terminée', className: 'border-border bg-muted text-muted-foreground' },
  CANCELLED: { label: 'Annulée', className: 'border-border bg-muted text-muted-foreground' },
  REJECTED: { label: 'Refusée', className: 'border-destructive/40 bg-destructive/10 text-destructive' },
}

// "2026-12-06" → "6 déc. 2026" ; en UTC pour ne pas décaler le jour selon le fuseau
export function formatDate(value, month = 'short') {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month,
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatPrice(value) {
  return Number(value).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
}

// Nombre de jours facturés, même calcul que le back
export function countDays(startDate, endDate) {
  return Math.round((new Date(endDate) - new Date(startDate)) / DAY_MS) + 1
}

// Même règle que le back (qui revérifie de toute façon) : sert seulement à afficher ou masquer le bouton
export function canCancel(reservation) {
  if (!['PENDING', 'CONFIRMED'].includes(reservation.status)) return false
  const hoursBeforeStart = (new Date(`${reservation.startDate}T00:00:00Z`) - Date.now()) / (60 * 60 * 1000)
  return hoursBeforeStart > CANCEL_MIN_HOURS
}
