import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiFetch } from '@/lib/api'
import { countDays, formatPrice } from '@/lib/reservations'

const MAX_DAYS = 30

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// Mêmes règles que le service du back (qui revérifie tout, dans une transaction)
function validate(startDate, endDate, today) {
  const errors = {}
  if (!startDate) errors.startDate = 'Choisissez une date de début'
  else if (startDate < today) errors.startDate = 'La date de début ne peut pas être dans le passé'
  if (!endDate) errors.endDate = 'Choisissez une date de retour'
  else if (startDate && endDate <= startDate) errors.endDate = 'La date de retour doit être après la date de début'
  else if (startDate && countDays(startDate, endDate) > MAX_DAYS) errors.endDate = `La location ne peut pas dépasser ${MAX_DAYS} jours`
  return errors
}

// Formulaire de réservation de la fiche moto : le client n'envoie que la moto et les dates,
// le prix affiché n'est qu'une estimation (le back recalcule toujours le vrai prix)
export default function ReservationForm({ motorcycle }) {
  const navigate = useNavigate()
  const today = new Date().toISOString().slice(0, 10)
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (motorcycle.status !== 'AVAILABLE') {
    return <p className="text-amber-400">Cette moto ne peut pas être réservée pour le moment.</p>
  }

  const days = startDate && endDate > startDate ? countDays(startDate, endDate) : 0

  async function handleSubmit(event) {
    event.preventDefault()
    setApiError('')
    const formErrors = validate(startDate, endDate, today)
    setErrors(formErrors)
    if (Object.keys(formErrors).length > 0) return

    setIsSubmitting(true)
    try {
      const reservation = await apiFetch('/reservations', {
        method: 'POST',
        body: { motorcycleId: motorcycle.id, startDate, endDate },
      })
      navigate(`/reservation/${reservation.id}`)
    } catch (error) {
      if (error.status === 422 && error.data?.errors) {
        // Erreur sur un champ précis (dates) : affichée sous le champ concerné
        setErrors(Object.fromEntries(Object.entries(error.data.errors).map(([field, messages]) => [field, messages[0]])))
      } else {
        // 409 (dates déjà prises, moto indisponible), 403 (permis) : message général
        setApiError(error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      }
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {apiError && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive">
          {apiError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="startDate">Départ</Label>
          <Input
            id="startDate"
            type="date"
            min={today}
            value={startDate}
            onChange={(event) => setStartDate(event.currentTarget.value)}
            aria-invalid={Boolean(errors.startDate)}
          />
          {errors.startDate && <p className="text-xs text-destructive">{errors.startDate}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="endDate">Retour</Label>
          <Input
            id="endDate"
            type="date"
            min={startDate ? addDays(startDate, 1) : today}
            value={endDate}
            onChange={(event) => setEndDate(event.currentTarget.value)}
            aria-invalid={Boolean(errors.endDate)}
          />
          {errors.endDate && <p className="text-xs text-destructive">{errors.endDate}</p>}
        </div>
      </div>

      {days > 0 && (
        <div className="flex justify-between rounded-md bg-muted/40 px-3 py-2 text-foreground">
          <span>
            {days} jour{days > 1 ? 's' : ''} × {formatPrice(motorcycle.dailyPrice)}
          </span>
          <span className="font-semibold text-primary">≈ {formatPrice(days * motorcycle.dailyPrice)}</span>
        </div>
      )}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Réservation…' : 'Réserver'}
      </Button>
      <p className="text-xs">La réservation sera « en attente » jusqu’à sa validation par notre équipe.</p>
    </form>
  )
}
