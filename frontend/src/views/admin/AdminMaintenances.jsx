import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import ConfirmModal from '@/components/ConfirmModal'
import DataTable from '@/components/DataTable'
import FormBuilder from '@/components/FormBuilder'
import { apiFetch } from '@/lib/api'
import { formatDate } from '@/lib/reservations'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

const TYPES = { REVISION: 'Révision', PNEUS: 'Pneus', REPARATION: 'Réparation', AUTRE: 'Autre' }
const STATUSES = { AVAILABLE: 'Disponible', MAINTENANCE: 'En maintenance', RETIRED: 'Retirée' }

function formatCost(value) {
  return Number(value).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

// Config du formulaire : mêmes règles que le modèle Maintenance du back
const MAINTENANCE_FIELDS = [
  { name: 'date', label: 'Date', type: 'date', required: true, max: today(), defaultValue: today() },
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    required: true,
    options: Object.entries(TYPES).map(([value, label]) => ({ value, label })),
  },
  { name: 'cost', label: 'Coût (€)', type: 'number', required: true, min: 0, step: '0.01' },
  { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Pièces changées, garage, kilométrage…' },
]

const COLUMNS = [
  { key: 'date', label: 'Date', sortable: true, render: ({ date }) => formatDate(date) },
  { key: 'type', label: 'Type', sortable: true, render: ({ type }) => TYPES[type] ?? type },
  { key: 'cost', label: 'Coût', sortable: true, render: ({ cost }) => formatCost(cost) },
  {
    key: 'notes',
    label: 'Notes',
    className: 'max-w-xs whitespace-normal',
    render: ({ notes }) => notes || <span className="text-muted-foreground">—</span>,
  },
]

export default function AdminMaintenances() {
  const { id } = useParams()
  const endpoint = `/admin/motorcycles/${id}/maintenances`
  const [type, setType] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  // Résumé (moto + coût total) : rechargé avec le filtre et après chaque changement
  const [summary, setSummary] = useState({ key: null, motorcycle: null, totalCost: 0, error: '' })
  const [notice, setNotice] = useState('')
  // null = formulaire fermé, 'new' = ajout, sinon l'entretien en cours de modification
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const summaryKey = `${endpoint}?type=${type}#${refreshKey}`
  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({ itemsPerPage: 1 })
    if (type) params.set('type', type)
    apiFetch(`${endpoint}?${params}`)
      .then(({ motorcycle, totalCost }) => {
        if (!ignore) setSummary({ key: summaryKey, motorcycle, totalCost, error: '' })
      })
      .catch((error) => {
        if (!ignore) {
          const message = error.status === 404 ? 'Moto introuvable' : error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard'
          setSummary({ key: summaryKey, motorcycle: null, totalCost: 0, error: message })
        }
      })
    return () => {
      ignore = true
    }
  }, [endpoint, type, summaryKey])

  function openForm(maintenance) {
    setEditing(maintenance)
    setNotice('')
  }

  // Les erreurs 422 de l'API remontent au FormBuilder, qui les affiche sous les champs
  async function handleSubmit(values) {
    if (editing === 'new') {
      await apiFetch(endpoint, { method: 'POST', body: values })
      setNotice('Entretien ajouté')
    } else {
      await apiFetch(`${endpoint}/${editing.id}`, { method: 'PUT', body: values })
      setNotice('Entretien modifié')
    }
    setEditing(null)
    setRefreshKey((key) => key + 1)
  }

  async function handleDelete() {
    await apiFetch(`${endpoint}/${toDelete.id}`, { method: 'DELETE' })
    setNotice('Entretien supprimé')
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

  return (
    <section className="space-y-6">
      <Link to="/admin/motorcycles" className="text-sm text-muted-foreground hover:text-foreground">
        ← Motos
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Entretiens</p>
          <h1 className="text-3xl font-semibold">{motorcycle ? `${motorcycle.Brand?.name} ${motorcycle.model}` : 'Chargement…'}</h1>
          {motorcycle && (
            <p className="text-sm text-muted-foreground">
              {motorcycle.year} · {motorcycle.mileage.toLocaleString('fr-FR')} km · {STATUSES[motorcycle.status] ?? motorcycle.status}
            </p>
          )}
        </div>
        {editing === null && <Button onClick={() => openForm('new')}>Nouvel entretien</Button>}
      </div>

      {notice && (
        <p role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      {editing !== null && (
        <Card>
          <CardHeader>
            <CardTitle>{editing === 'new' ? 'Nouvel entretien' : 'Modifier l’entretien'}</CardTitle>
          </CardHeader>
          <CardContent>
            <FormBuilder
              key={editing === 'new' ? 'new' : editing.id}
              fields={MAINTENANCE_FIELDS}
              initialValues={editing === 'new' ? {} : editing}
              submitLabel={editing === 'new' ? 'Ajouter' : 'Enregistrer'}
              onSubmit={handleSubmit}
              onCancel={() => setEditing(null)}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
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
        <Card size="sm" className="min-w-48">
          <CardHeader>
            <CardDescription>{type ? `Coût total (${TYPES[type].toLowerCase()})` : 'Coût total'}</CardDescription>
            <CardTitle className={`text-2xl ${summary.key !== summaryKey ? 'opacity-50' : ''}`}>{formatCost(summary.totalCost)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <DataTable
        endpoint={endpoint}
        columns={COLUMNS}
        params={{ type }}
        defaultSort="-date"
        emptyMessage="Aucun entretien enregistré pour cette moto."
        refreshKey={refreshKey}
        actions={(maintenance) => (
          <>
            <Button size="sm" variant="outline" onClick={() => openForm(maintenance)}>
              Modifier
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setToDelete(maintenance)}>
              Supprimer
            </Button>
          </>
        )}
      />

      <ConfirmModal
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Supprimer cet entretien ?"
        description={toDelete ? `${TYPES[toDelete.type] ?? toDelete.type} du ${formatDate(toDelete.date)}, ${formatCost(toDelete.cost)}. Cette action est définitive.` : ''}
        confirmLabel="Supprimer"
        pendingLabel="Suppression…"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </section>
  )
}
