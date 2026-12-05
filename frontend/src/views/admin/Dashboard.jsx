import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import ReservationStatusBadge from '@/components/ReservationStatusBadge'
import RevenueChart from '@/components/RevenueChart'
import { apiFetch } from '@/lib/api'
import { formatDate, formatPrice, RESERVATION_STATUSES } from '@/lib/reservations'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

const PERIODS = [
  { value: 3, label: '3 derniers mois' },
  { value: 6, label: '6 derniers mois' },
  { value: 12, label: '12 derniers mois' },
]

// Pages de gestion : une carte par page admin
const ADMIN_PAGES = [
  { to: '/admin/reservations', title: 'Réservations', description: 'Confirmer ou refuser les demandes des clients' },
  { to: '/admin/motorcycles', title: 'Motos', description: 'Ajouter, modifier, publier ou retirer une moto' },
  { to: '/admin/brands', title: 'Marques', description: 'Ajouter, modifier ou supprimer une marque' },
  { to: '/admin/users', title: 'Utilisateurs', description: 'Consulter les comptes et gérer les droits d’administrateur' },
]

// Chiffre clé : un nombre en grand, son libellé, et un lien vers la page où agir
function StatTile({ label, value, hint, to, highlight = false }) {
  const content = (
    <Card className={highlight ? 'h-full border-primary/50' : 'h-full'}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className={`text-3xl ${highlight ? 'text-primary' : ''}`}>{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  )
  return to ? (
    <Link to={to} className="rounded-xl transition-opacity hover:opacity-80">
      {content}
    </Link>
  ) : (
    content
  )
}

export default function Dashboard() {
  const [months, setMonths] = useState(6)
  const [result, setResult] = useState({ months: null, stats: null, error: '' })
  // Chargement : tant que les statistiques affichées ne correspondent pas à la période choisie
  const isLoading = result.months !== months

  useEffect(() => {
    let ignore = false
    apiFetch(`/admin/stats?months=${months}`)
      .then((stats) => {
        if (!ignore) setResult({ months, stats, error: '' })
      })
      .catch((error) => {
        if (!ignore) setResult({ months, stats: null, error: error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard' })
      })
    return () => {
      ignore = true
    }
  }, [months])

  const { stats } = result

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Administration</h1>
          {stats && (
            <p className="text-sm text-muted-foreground">
              Du {formatDate(stats.period.from)} au {formatDate(stats.period.to)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="period">Période</Label>
          <select id="period" className={SELECT_CLASS} value={months} onChange={(event) => setMonths(Number(event.target.value))}>
            {PERIODS.map((period) => (
              <option key={period.value} value={period.value}>
                {period.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {result.error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {result.error}
        </p>
      )}

      {!stats && !result.error && <p className="text-muted-foreground">Chargement des statistiques…</p>}

      {stats && (
        <div className={`space-y-6 transition-opacity ${isLoading ? 'opacity-50' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Chiffre d’affaires" value={formatPrice(stats.totals.revenue)} hint="Locations commencées sur la période" />
            <StatTile label="Locations" value={stats.totals.rentals} hint="Motos remises aux clients" />
            <StatTile
              label="Demandes en attente"
              value={stats.reservationsByStatus.CONFIRMED}
              hint="À confirmer ou refuser"
              to="/admin/reservations"
              highlight={stats.reservationsByStatus.CONFIRMED > 0}
            />
            <StatTile
              label="Motos en maintenance"
              value={stats.motorcyclesByStatus.MAINTENANCE}
              hint={`${stats.motorcyclesByStatus.AVAILABLE} disponibles`}
              to="/admin/motorcycles"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Chiffre d’affaires par mois</CardTitle>
                <CardDescription>Chaque location compte dans le mois où elle commence</CardDescription>
              </CardHeader>
              <CardContent>
                <RevenueChart data={stats.revenueByMonth} />
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Motos les plus louées</CardTitle>
              </CardHeader>
              <CardContent>
                {stats.topMotorcycles.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune location sur la période.</p>
                ) : (
                  <ol className="divide-y divide-border">
                    {stats.topMotorcycles.map(({ motorcycle, rentals, revenue }, index) => (
                      <li key={motorcycle.id} className="flex items-center gap-3 py-2 text-sm">
                        <span className="w-5 text-muted-foreground">{index + 1}.</span>
                        <span className="flex-1 truncate">
                          {motorcycle.Brand?.name} {motorcycle.model}
                        </span>
                        <span className="text-right">
                          {rentals} location{rentals > 1 ? 's' : ''}
                          <span className="block text-xs text-muted-foreground">{formatPrice(revenue)}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Centrée sous le graphique et le classement */}
          <Card className="mx-auto w-full max-w-md">
            <CardHeader>
              <CardTitle>Réservations par statut</CardTitle>
              <CardDescription>Toutes périodes confondues</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {Object.keys(RESERVATION_STATUSES).map((status) => (
                  <li key={status} className="flex items-center justify-between py-2 text-sm">
                    <ReservationStatusBadge status={status} />
                    <span className="font-medium">{stats.reservationsByStatus[status] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Gestion</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ADMIN_PAGES.map((page) => (
            <Link key={page.to} to={page.to} className="rounded-xl transition-colors hover:bg-muted/40">
              <Card className="h-full bg-transparent">
                <CardHeader>
                  <CardTitle>{page.title}</CardTitle>
                  <CardDescription>{page.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
