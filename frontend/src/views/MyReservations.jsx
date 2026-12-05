import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { apiFetch } from '@/lib/api'

const ITEMS_PER_PAGE = 5

// Libellé et couleur du badge pour chaque statut renvoyé par l'API
const STATUSES = {
  PENDING: { label: 'En attente', className: 'border-amber-500/40 bg-amber-500/10 text-amber-400' },
  CONFIRMED: { label: 'Confirmée', className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' },
  ONGOING: { label: 'En cours', className: 'border-sky-500/40 bg-sky-500/10 text-sky-400' },
  COMPLETED: { label: 'Terminée', className: 'border-border bg-muted text-muted-foreground' },
  CANCELLED: { label: 'Annulée', className: 'border-border bg-muted text-muted-foreground' },
  REJECTED: { label: 'Refusée', className: 'border-destructive/40 bg-destructive/10 text-destructive' },
}

// "2026-12-06" → "6 déc. 2026" ; en UTC pour ne pas décaler le jour selon le fuseau
function formatDate(value) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function formatPrice(value) {
  return Number(value).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
}

function StatusBadge({ status }) {
  const { label, className } = STATUSES[status] ?? { label: status, className: '' }
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}>{label}</span>
}

function ReservationCard({ reservation }) {
  const motorcycle = reservation.Motorcycle
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {motorcycle?.imageUrl && (
          <img src={motorcycle.imageUrl} alt="" className="h-24 w-full rounded-md object-cover sm:w-36" />
        )}
        <div className="flex-1 space-y-1">
          <p className="text-sm text-muted-foreground">{motorcycle?.Brand?.name}</p>
          <p className="text-lg font-semibold">{motorcycle?.model}</p>
          <p className="text-sm">
            Du {formatDate(reservation.startDate)} au {formatDate(reservation.endDate)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <StatusBadge status={reservation.status} />
          <p className="text-lg font-semibold text-primary">{formatPrice(reservation.totalPrice)}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export default function MyReservations() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [reservations, setReservations] = useState([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  // Recharge la liste à chaque changement de filtre ou de page
  useEffect(() => {
    let ignore = false // ignore une réponse arrivée après un changement de filtre plus récent
    // « Toutes » : on n'envoie pas de paramètre status du tout (le back refuse un statut vide)
    const params = new URLSearchParams({ page, itemsPerPage: ITEMS_PER_PAGE })
    if (status) params.set('status', status)
    apiFetch(`/reservations?${params}`)
      .then(({ data, total }) => {
        if (ignore) return
        setReservations(data)
        setTotal(total)
      })
      .catch((error) => {
        if (!ignore) setError(error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      })
      .finally(() => {
        if (!ignore) setIsLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [status, page])

  const pageCount = Math.max(Math.ceil(total / ITEMS_PER_PAGE), 1)

  // Affiche « Chargement… » dès le clic ; l'effet ci-dessus lance ensuite la requête
  function showPage(newStatus, newPage) {
    if (newStatus === status && newPage === page) return // même page : l'effet ne relancerait pas la requête
    setStatus(newStatus)
    setPage(newPage)
    setIsLoading(true)
    setError('')
  }

  const filters = [['', 'Toutes'], ...Object.entries(STATUSES).map(([key, { label }]) => [key, label])]

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-semibold">Mes réservations</h1>

      <div className="flex flex-wrap gap-2">
        {filters.map(([key, label]) => (
          <Button key={key} size="sm" variant={status === key ? 'default' : 'outline'} onClick={() => showPage(key, 1)}>
            {label}
          </Button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : error ? null : reservations.length === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-muted-foreground">
            {status ? 'Aucune réservation avec ce statut.' : 'Vous n’avez encore aucune réservation.'}
          </p>
          <Button asChild>
            <Link to="/catalog">Parcourir le catalogue</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {reservations.map((reservation) => (
            <ReservationCard key={reservation.id} reservation={reservation} />
          ))}
        </div>
      )}

      {total > ITEMS_PER_PAGE && (
        <div className="flex items-center justify-center gap-4">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => showPage(status, page - 1)}>
            Précédent
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} / {pageCount}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => showPage(status, page + 1)}>
            Suivant
          </Button>
        </div>
      )}
    </section>
  )
}
