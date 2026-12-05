import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

const WEEK_DAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']

// Toutes les dates sont manipulées en UTC et au format "AAAA-MM-JJ", comme l'API : pas de décalage de fuseau
function toIso(year, month, day) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
}

// Une moto est occupée du jour de départ jusqu'à la veille du retour : le jour du retour reste réservable
function isBooked(day, ranges) {
  return ranges.some(({ startDate, endDate }) => day >= startDate && day <= endDate)
}

// Calendrier d'un mois : jours déjà réservés barrés, jours passés grisés.
// ranges = réponse de GET /motorcycles/:id/availability : [{ startDate, endDate }]
export default function AvailabilityCalendar({ ranges }) {
  const today = new Date().toISOString().slice(0, 10)
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() }
  })

  const daysInMonth = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate()
  // getUTCDay : 0 = dimanche ; on décale pour commencer la semaine le lundi
  const firstWeekDay = (new Date(Date.UTC(month.year, month.month, 1)).getUTCDay() + 6) % 7
  const title = new Date(Date.UTC(month.year, month.month, 1)).toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const isCurrentMonth = toIso(month.year, month.month, 1) <= today.slice(0, 8) + '01'

  function changeMonth(delta) {
    const date = new Date(Date.UTC(month.year, month.month + delta, 1))
    setMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon-sm" aria-label="Mois précédent" disabled={isCurrentMonth} onClick={() => changeMonth(-1)}>
          <ChevronLeft />
        </Button>
        <p className="font-medium capitalize">{title}</p>
        <Button variant="ghost" size="icon-sm" aria-label="Mois suivant" onClick={() => changeMonth(1)}>
          <ChevronRight />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {WEEK_DAYS.map((day) => (
          <span key={day} className="py-1 text-xs text-muted-foreground">
            {day}
          </span>
        ))}
        {Array.from({ length: firstWeekDay }, (_, index) => (
          <span key={`empty-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = toIso(month.year, month.month, index + 1)
          const booked = isBooked(day, ranges)
          const past = day < today
          let className = 'rounded-md py-1.5'
          if (past) className += ' text-muted-foreground/40'
          else if (booked) className += ' bg-destructive/15 text-destructive line-through'
          else className += ' bg-emerald-500/10 text-emerald-400'
          return (
            <span key={day} className={className} title={booked && !past ? 'Déjà réservé' : undefined}>
              {index + 1}
            </span>
          )
        })}
      </div>

      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-emerald-500/30" /> Disponible
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-destructive/30" /> Déjà réservé
        </span>
      </div>
    </div>
  )
}
