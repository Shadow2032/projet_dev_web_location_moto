import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Bike } from 'lucide-react'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import ReservationForm from '@/components/ReservationForm'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/api'

const CATEGORIES = { SPORT: 'Sportive', ROADSTER: 'Roadster', TOURING: 'Routière', CUSTOM: 'Custom', ADVENTURE: 'Trail' }
const STATUSES = {
  AVAILABLE: { label: 'Disponible à la location', className: 'text-emerald-400' },
  MAINTENANCE: { label: 'En maintenance : réservation impossible pour le moment', className: 'text-amber-400' },
  RETIRED: { label: 'Retirée de la location', className: 'text-muted-foreground' },
}

function formatPrice(value) {
  return Number(value).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
}

function Spec({ label, value }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}

export default function MotorcycleDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const [state, setState] = useState({ id: null, motorcycle: null, ranges: [], error: '' })

  // La fiche et les dates prises sont chargées ensemble ; une moto non publiée répond 404 comme une moto inexistante
  useEffect(() => {
    let ignore = false
    Promise.all([apiFetch(`/motorcycles/${id}`), apiFetch(`/motorcycles/${id}/availability`)])
      .then(([motorcycle, ranges]) => {
        if (!ignore) setState({ id, motorcycle, ranges, error: '' })
      })
      .catch((error) => {
        if (ignore) return
        const message = error.status === 404 ? 'Moto introuvable' : error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard'
        setState({ id, motorcycle: null, ranges: [], error: message })
      })
    return () => {
      ignore = true
    }
  }, [id])

  if (state.id !== id) return <p className="text-muted-foreground">Chargement…</p>

  if (state.error) {
    return (
      <section className="flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{state.error}</h1>
        <p className="text-muted-foreground">Cette moto n’existe pas ou n’est plus proposée à la location.</p>
        <Button variant="outline" asChild>
          <Link to="/catalog">Retour au catalogue</Link>
        </Button>
      </section>
    )
  }

  const { motorcycle, ranges } = state
  const status = STATUSES[motorcycle.status] ?? { label: motorcycle.status, className: '' }

  return (
    <section className="space-y-6">
      <Link to="/catalog" className="text-sm text-muted-foreground hover:text-foreground">
        ← Catalogue
      </Link>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          {/* Photo principale ; tant qu'il n'y en a pas, un emplacement neutre */}
          {motorcycle.imageUrl ? (
            <img src={motorcycle.imageUrl} alt={`${motorcycle.Brand?.name} ${motorcycle.model}`} className="aspect-video w-full rounded-xl object-cover" />
          ) : (
            <div className="flex aspect-video w-full items-center justify-center rounded-xl border bg-muted/30">
              <Bike className="size-16 text-muted-foreground/40" />
            </div>
          )}

          <div>
            <p className="text-muted-foreground">
              {motorcycle.Brand?.name} · {motorcycle.Brand?.country}
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{motorcycle.model}</h1>
            <p className={`mt-1 text-sm ${status.className}`}>{status.label}</p>
          </div>

          {motorcycle.description && <p className="text-lg text-muted-foreground">{motorcycle.description}</p>}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Spec label="Catégorie" value={CATEGORIES[motorcycle.category] ?? motorcycle.category} />
            <Spec label="Année" value={motorcycle.year} />
            <Spec label="Cylindrée" value={`${motorcycle.engineCc} cm³`} />
            <Spec label="Puissance" value={`${motorcycle.horsepower} ch`} />
            <Spec label="Kilométrage" value={`${motorcycle.mileage.toLocaleString('fr-FR')} km`} />
            <Spec label="Caution" value={formatPrice(motorcycle.depositAmount)} />
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-3xl text-foreground">
                {formatPrice(motorcycle.dailyPrice)} <span className="text-base font-normal text-muted-foreground">/ jour</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>Caution de {formatPrice(motorcycle.depositAmount)}, rendue au retour de la moto.</p>
              {motorcycle.engineCc > 900 && <p>Permis A depuis au moins 3 ans exigé (moto de plus de 900 cm³).</p>}
              {user ? (
                <ReservationForm motorcycle={motorcycle} />
              ) : (
                <Button className="w-full" asChild>
                  <Link to="/login" state={{ from: location.pathname }}>
                    Se connecter pour réserver
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Disponibilités</CardTitle>
            </CardHeader>
            <CardContent>
              <AvailabilityCalendar ranges={ranges} />
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}
