import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import ReservationStatusBadge from '@/components/ReservationStatusBadge'
import { apiFetch } from '@/lib/api'
import { canCancel, countDays, formatDate, formatPrice } from '@/lib/reservations'

const CATEGORIES = { SPORT: 'Sportive', ROADSTER: 'Roadster', TOURING: 'Routière', CUSTOM: 'Custom', ADVENTURE: 'Trail' }

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/reservations" className="text-sm text-muted-foreground hover:text-foreground">
      ← Mes réservations
    </Link>
  )
}

export default function ReservationDetail() {
  const { id } = useParams()
  const [reservation, setReservation] = useState(null)
  const [loadedId, setLoadedId] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  // La réservation d'un autre client répond 404 : on affiche « introuvable », sans rien révéler de plus
  useEffect(() => {
    let ignore = false
    apiFetch(`/reservations/${id}`)
      .then((data) => {
        if (ignore) return
        setReservation(data)
        setLoadError(null)
      })
      .catch((error) => {
        if (!ignore) setLoadError(error.status === 404 ? 'Réservation introuvable' : error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      })
      .finally(() => {
        if (!ignore) setLoadedId(id)
      })
    return () => {
      ignore = true
    }
  }, [id])

  async function handleCancel() {
    setIsCancelling(true)
    setCancelError('')
    try {
      // Le back renvoie la réservation à jour (statut CANCELLED) : on l'affiche directement
      setReservation(await apiFetch(`/reservations/${id}/cancel`, { method: 'PATCH' }))
      setIsConfirming(false)
    } catch (error) {
      setCancelError(error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
    } finally {
      setIsCancelling(false)
    }
  }

  if (loadedId !== id) return <p className="text-muted-foreground">Chargement…</p>

  if (loadError) {
    return (
      <section className="flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{loadError}</h1>
        <p className="text-muted-foreground">Cette réservation n’existe pas ou ne vous appartient pas.</p>
        <Button variant="outline" asChild>
          <Link to="/reservations">Retour à mes réservations</Link>
        </Button>
      </section>
    )
  }

  const motorcycle = reservation.Motorcycle
  const days = countDays(reservation.startDate, reservation.endDate)

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <BackLink />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{motorcycle.Brand?.name}</p>
          <h1 className="text-3xl font-semibold">{motorcycle.model}</h1>
        </div>
        <ReservationStatusBadge status={reservation.status} />
      </div>

      {motorcycle.imageUrl && <img src={motorcycle.imageUrl} alt="" className="aspect-video w-full rounded-xl object-cover" />}

      <Card>
        <CardHeader>
          <CardTitle>Location</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border">
            <Row label="Début">{formatDate(reservation.startDate, 'long')}</Row>
            <Row label="Retour">{formatDate(reservation.endDate, 'long')}</Row>
            <Row label="Durée">
              {days} jour{days > 1 ? 's' : ''} × {formatPrice(motorcycle.dailyPrice)}
            </Row>
            <Row label="Prix total">
              <span className="text-lg text-primary">{formatPrice(reservation.totalPrice)}</span>
            </Row>
            <Row label="Caution (rendue au retour)">{formatPrice(motorcycle.depositAmount)}</Row>
            <Row label="Réservée le">{new Date(reservation.createdAt).toLocaleDateString('fr-FR')}</Row>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Moto</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border">
            <Row label="Catégorie">{CATEGORIES[motorcycle.category] ?? motorcycle.category}</Row>
            <Row label="Année">{motorcycle.year}</Row>
            <Row label="Cylindrée">{motorcycle.engineCc} cm³</Row>
          </dl>
        </CardContent>
      </Card>

      {cancelError && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {cancelError}
        </p>
      )}

      {canCancel(reservation) &&
        (isConfirming ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 p-4">
            <p className="flex-1 text-sm">Annuler cette réservation ? Cette action est définitive.</p>
            <Button variant="outline" onClick={() => setIsConfirming(false)} disabled={isCancelling}>
              Non, la garder
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={isCancelling}>
              {isCancelling ? 'Annulation…' : 'Oui, annuler'}
            </Button>
          </div>
        ) : (
          <Button variant="destructive" onClick={() => setIsConfirming(true)}>
            Annuler la réservation
          </Button>
        ))}

      {['PENDING', 'CONFIRMED'].includes(reservation.status) && !canCancel(reservation) && (
        <p className="text-sm text-muted-foreground">
          L’annulation en ligne n’est plus possible à moins de 48 h du début de la location.
        </p>
      )}
    </section>
  )
}
