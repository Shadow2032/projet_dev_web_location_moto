import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import DataTable from '@/components/DataTable'
import FormBuilder from '@/components/FormBuilder'
import ReservationStatusBadge from '@/components/ReservationStatusBadge'
import { apiFetch } from '@/lib/api'
import { formatDate } from '@/lib/reservations'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

const TYPES = { CHECKOUT: 'Départ', RETURN: 'Retour' }
const STATUSES = { AVAILABLE: 'Disponible', MAINTENANCE: 'En maintenance', RETIRED: 'Retirée' }

// État des lieux à faire selon le statut de la réservation (même règle que le back)
const NEXT_STEP = { CONFIRMED: 'CHECKOUT', ONGOING: 'RETURN' }

function clientName(user) {
  return user ? `${user.firstName} ${user.lastName}` : '—'
}

function formatDateTime(value) {
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}

// Config du formulaire : mêmes règles que le modèle UsageLog du back.
// Le compteur ne recule jamais : minimum = kilométrage actuel de la moto (le back revérifie, au retour, par rapport au départ)
function usageLogFields(type, motorcycle) {
  const fields = [
    {
      name: 'mileage',
      label: 'Kilométrage (km)',
      type: 'number',
      required: true,
      integer: true,
      min: motorcycle.mileage,
      defaultValue: motorcycle.mileage,
    },
    { name: 'fuelLevel', label: 'Essence (%)', type: 'number', required: true, integer: true, min: 0, max: 100 },
    {
      name: 'conditionNotes',
      label: 'État de la moto',
      type: 'textarea',
      fullWidth: true,
      placeholder: 'Rayures, pneus, propreté, accessoires remis…',
    },
  ]
  // Un dommage ne se constate qu'au retour : la moto passera alors en maintenance
  if (type === 'RETURN') {
    fields.push({
      name: 'damageReported',
      label: 'Dommage constaté (la moto passera en maintenance)',
      type: 'checkbox',
      defaultValue: false,
      fullWidth: true,
    })
  }
  return fields
}

// Locations de cette moto à remettre au client (confirmées) ou à récupérer (en cours)
const TODO_COLUMNS = [
  { key: 'client', label: 'Client', render: ({ User: user }) => clientName(user) },
  {
    key: 'startDate',
    label: 'Dates',
    sortable: true,
    render: ({ startDate, endDate }) => `${formatDate(startDate)} → ${formatDate(endDate)}`,
  },
  { key: 'status', label: 'Statut', render: ({ status }) => <ReservationStatusBadge status={status} /> },
]

const HISTORY_COLUMNS = [
  { key: 'createdAt', label: 'Date', sortable: true, render: ({ createdAt }) => formatDateTime(createdAt) },
  { key: 'type', label: 'Type', render: ({ type }) => TYPES[type] ?? type },
  { key: 'client', label: 'Client', render: ({ Reservation: reservation }) => clientName(reservation?.User) },
  { key: 'mileage', label: 'Kilométrage', sortable: true, render: ({ mileage }) => `${mileage.toLocaleString('fr-FR')} km` },
  { key: 'fuelLevel', label: 'Essence', sortable: true, render: ({ fuelLevel }) => `${fuelLevel} %` },
  {
    key: 'damageReported',
    label: 'Dommage',
    render: ({ damageReported }) =>
      damageReported ? <span className="font-medium text-destructive">Oui</span> : <span className="text-muted-foreground">Non</span>,
  },
  {
    key: 'conditionNotes',
    label: 'Notes',
    className: 'max-w-xs whitespace-normal',
    render: ({ conditionNotes }) => conditionNotes || <span className="text-muted-foreground">—</span>,
  },
  { key: 'createdBy', label: 'Fait par', render: ({ createdBy }) => clientName(createdBy) },
]

export default function AdminUsageLogs() {
  const { id } = useParams()
  const endpoint = `/admin/motorcycles/${id}/usage-logs`
  const [type, setType] = useState('')
  const [damage, setDamage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  // Résumé de la moto : rechargé après chaque état des lieux (kilométrage et statut peuvent changer)
  const [summary, setSummary] = useState({ motorcycle: null, error: '' })
  const [notice, setNotice] = useState('')
  // Réservation dont on remplit l'état des lieux (null = formulaire fermé)
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    let ignore = false
    apiFetch(`${endpoint}?itemsPerPage=1`)
      .then(({ motorcycle }) => {
        if (!ignore) setSummary({ motorcycle, error: '' })
      })
      .catch((error) => {
        if (!ignore) {
          const message = error.status === 404 ? 'Moto introuvable' : error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard'
          setSummary({ motorcycle: null, error: message })
        }
      })
    return () => {
      ignore = true
    }
  }, [endpoint, refreshKey])

  function openForm(reservation) {
    setCurrent(reservation)
    setNotice('')
  }

  // Les erreurs 422 (kilométrage trop bas…) remontent au FormBuilder ; une 409 s'affiche en haut du formulaire
  async function handleSubmit(values) {
    const step = NEXT_STEP[current.status]
    const usageLog = await apiFetch(`/admin/reservations/${current.id}/usage-logs`, {
      method: 'POST',
      body: { ...values, type: step },
    })
    if (step === 'CHECKOUT') {
      setNotice(`Départ enregistré : la location de ${clientName(current.User)} est en cours`)
    } else {
      setNotice(
        usageLog.damageReported
          ? `Retour enregistré : la location est terminée et la moto passe en maintenance`
          : `Retour enregistré : la location de ${clientName(current.User)} est terminée`,
      )
    }
    setCurrent(null)
    setRefreshKey((key) => key + 1)
  }

  const { motorcycle } = summary

  if (summary.error && !motorcycle) {
    return (
      <section className="flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{summary.error}</h1>
        <Button variant="outline" asChild>
          <Link to="/admin/motorcycles">Retour aux motos</Link>
        </Button>
      </section>
    )
  }

  const step = current ? NEXT_STEP[current.status] : null

  return (
    <section className="space-y-6">
      <Link to="/admin/motorcycles" className="text-sm text-muted-foreground hover:text-foreground">
        ← Motos
      </Link>

      <div>
        <p className="text-sm text-muted-foreground">États des lieux</p>
        <h1 className="text-3xl font-semibold">{motorcycle ? `${motorcycle.Brand?.name} ${motorcycle.model}` : 'Chargement…'}</h1>
        {motorcycle && (
          <p className="text-sm text-muted-foreground">
            {motorcycle.year} · {motorcycle.mileage.toLocaleString('fr-FR')} km · {STATUSES[motorcycle.status] ?? motorcycle.status}
          </p>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      {current && motorcycle && (
        <Card>
          <CardHeader>
            <CardTitle>{step === 'CHECKOUT' ? 'État des lieux de départ' : 'État des lieux de retour'}</CardTitle>
            <CardDescription>
              {clientName(current.User)}, du {formatDate(current.startDate)} au {formatDate(current.endDate)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormBuilder
              key={current.id}
              fields={usageLogFields(step, motorcycle)}
              initialValues={{}}
              submitLabel={step === 'CHECKOUT' ? 'Remettre la moto' : 'Enregistrer le retour'}
              onSubmit={handleSubmit}
              onCancel={() => setCurrent(null)}
            />
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">À faire</h2>
        <DataTable
          endpoint="/admin/reservations"
          columns={TODO_COLUMNS}
          params={{ motorcycleId: id, status: 'CONFIRMED,ONGOING' }}
          defaultSort="startDate"
          emptyMessage="Aucune location à remettre ou à récupérer pour cette moto."
          refreshKey={refreshKey}
          actions={(reservation) => (
            <Button size="sm" onClick={() => openForm(reservation)} disabled={current?.id === reservation.id}>
              {reservation.status === 'CONFIRMED' ? 'Départ' : 'Retour'}
            </Button>
          )}
        />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-xl font-semibold">Historique</h2>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="type">Type</Label>
              <select id="type" className={SELECT_CLASS} value={type} onChange={(event) => setType(event.target.value)}>
                <option value="">Tous</option>
                {Object.entries(TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="damage">Dommage</Label>
              <select id="damage" className={SELECT_CLASS} value={damage} onChange={(event) => setDamage(event.target.value)}>
                <option value="">Tous</option>
                <option value="true">Avec dommage</option>
                <option value="false">Sans dommage</option>
              </select>
            </div>
          </div>
        </div>
        <DataTable
          endpoint={endpoint}
          columns={HISTORY_COLUMNS}
          params={{ type, damageReported: damage }}
          defaultSort="-createdAt"
          emptyMessage="Aucun état des lieux pour cette moto."
          refreshKey={refreshKey}
        />
      </div>
    </section>
  )
}
