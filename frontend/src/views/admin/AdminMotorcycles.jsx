import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import ConfirmModal from '@/components/ConfirmModal'
import DataTable from '@/components/DataTable'
import FormBuilder from '@/components/FormBuilder'
import { apiFetch } from '@/lib/api'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

const CATEGORIES = { SPORT: 'Sportive', ROADSTER: 'Roadster', TOURING: 'Routière', CUSTOM: 'Custom', ADVENTURE: 'Trail' }
const STATUSES = {
  AVAILABLE: { label: 'Disponible', className: 'text-emerald-400' },
  MAINTENANCE: { label: 'En maintenance', className: 'text-amber-400' },
  RETIRED: { label: 'Retirée', className: 'text-muted-foreground' },
}

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} €`
}

// Config du formulaire : mêmes règles que le modèle Motorcycle du back (qui revérifie de toute façon).
// Le statut n'en fait pas partie : il a sa propre route (PATCH /motorcycles/:id/status)
function motorcycleFields(brands) {
  const nextYear = new Date().getFullYear() + 1
  return [
    {
      name: 'brandId',
      label: 'Marque',
      type: 'select',
      required: true,
      options: brands.map((brand) => ({ value: brand.name, label: brand.name })),
    },
    { name: 'model', label: 'Modèle', required: true, placeholder: 'Panigale V4 S' },
    { name: 'year', label: 'Année', type: 'number', required: true, integer: true, min: 1900, max: nextYear },
    {
      name: 'category',
      label: 'Catégorie',
      type: 'select',
      required: true,
      options: Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })),
    },
    { name: 'engineCc', label: 'Cylindrée (cm³)', type: 'number', required: true, integer: true, min: 50 },
    { name: 'horsepower', label: 'Puissance (ch)', type: 'number', required: true, integer: true, min: 1 },
    { name: 'dailyPrice', label: 'Prix par jour (€)', type: 'number', required: true, min: 0 },
    { name: 'depositAmount', label: 'Caution (€)', type: 'number', required: true, min: 0 },
    { name: 'mileage', label: 'Kilométrage', type: 'number', required: true, integer: true, min: 0, defaultValue: 0 },
    // Même règle que le back : adresse web, ou photo du dossier public/images du front
    {
      name: 'imageUrl',
      label: 'Photo (adresse de l’image)',
      type: 'text',
      placeholder: 'https://… ou /images/…',
      help: 'Facultatif',
      pattern: { value: /^(https?:\/\/\S+|\/images\/[\w.-]+)$/, message: 'Adresse invalide (https://… ou /images/…)' },
    },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'isPublished', label: 'Publiée dans le catalogue', type: 'checkbox', defaultValue: false },
  ]
}

export default function AdminMotorcycles() {
  const [brands, setBrands] = useState([])
  const [filters, setFilters] = useState({ status: '', isPublished: '', brand: '' })
  const [refreshKey, setRefreshKey] = useState(0)
  const [notice, setNotice] = useState(null)
  // null = formulaire fermé, 'new' = création, sinon la moto en cours de modification
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  // Marques : pour le filtre et pour la liste déroulante du formulaire
  useEffect(() => {
    let ignore = false
    apiFetch('/brands')
      .then((data) => {
        if (!ignore) setBrands(data)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  function setFilter(name, value) {
    setFilters((previous) => ({ ...previous, [name]: value }))
  }

  function openForm(motorcycle) {
    setEditing(motorcycle)
    setNotice(null)
  }

  // Les erreurs 422 de l'API (marque introuvable, année invalide…) remontent au FormBuilder, sous les champs
  async function handleSubmit(values) {
    const saved =
      editing === 'new'
        ? await apiFetch('/motorcycles', { method: 'POST', body: values })
        : await apiFetch(`/motorcycles/${editing.id}`, { method: 'PUT', body: values })
    setNotice({ type: 'success', text: `${saved.Brand?.name} ${saved.model} ${editing === 'new' ? 'ajoutée' : 'modifiée'}` })
    setEditing(null)
    setRefreshKey((key) => key + 1)
  }

  async function handleStatusChange(motorcycle, status) {
    setNotice(null)
    try {
      await apiFetch(`/motorcycles/${motorcycle.id}/status`, { method: 'PATCH', body: { status } })
      setNotice({ type: 'success', text: `${motorcycle.Brand?.name} ${motorcycle.model} : ${STATUSES[status].label.toLowerCase()}` })
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setNotice({ type: 'error', text: error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard' })
    }
  }

  // Une moto déjà louée répond 409 : la ConfirmModal affiche le message (conseil : la passer en « Retirée »)
  async function handleDelete() {
    await apiFetch(`/motorcycles/${toDelete.id}`, { method: 'DELETE' })
    setNotice({ type: 'success', text: `${toDelete.Brand?.name} ${toDelete.model} supprimée` })
    setRefreshKey((key) => key + 1)
  }

  const columns = [
    {
      key: 'model',
      label: 'Moto',
      sortable: true,
      render: (motorcycle) => (
        <div>
          <p className="font-medium">
            {motorcycle.Brand?.name} {motorcycle.model}
          </p>
          <p className="text-xs text-muted-foreground">
            {motorcycle.year} · {CATEGORIES[motorcycle.category] ?? motorcycle.category} · {motorcycle.engineCc} cm³
          </p>
        </div>
      ),
    },
    { key: 'dailyPrice', label: 'Prix / jour', sortable: true, render: ({ dailyPrice }) => formatPrice(dailyPrice) },
    { key: 'mileage', label: 'Km', sortable: true, render: ({ mileage }) => mileage.toLocaleString('fr-FR') },
    {
      key: 'status',
      label: 'Statut',
      sortable: true,
      // Changement de statut directement dans le tableau (PATCH /motorcycles/:id/status)
      render: (motorcycle) => (
        <select
          aria-label={`Statut de ${motorcycle.model}`}
          className={`${SELECT_CLASS} ${STATUSES[motorcycle.status]?.className ?? ''}`}
          value={motorcycle.status}
          onChange={(event) => handleStatusChange(motorcycle, event.target.value)}
        >
          {Object.entries(STATUSES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'isPublished',
      label: 'Catalogue',
      render: ({ isPublished }) => (isPublished ? 'Publiée' : <span className="text-muted-foreground">Non publiée</span>),
    },
  ]

  return (
    <section className="space-y-6">
      <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
        ← Administration
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Motos</h1>
        {editing === null && <Button onClick={() => openForm('new')}>Nouvelle moto</Button>}
      </div>

      {notice && (
        <p
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={
            notice.type === 'error'
              ? 'rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive'
              : 'rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm'
          }
        >
          {notice.text}
        </p>
      )}

      {editing !== null && (
        <Card>
          <CardHeader>
            <CardTitle>{editing === 'new' ? 'Nouvelle moto' : `Modifier ${editing.Brand?.name} ${editing.model}`}</CardTitle>
          </CardHeader>
          <CardContent>
            {/* key : un formulaire neuf pour chaque moto ouverte (et quand les marques arrivent) */}
            <FormBuilder
              key={`${editing === 'new' ? 'new' : editing.id}-${brands.length}`}
              fields={motorcycleFields(brands)}
              initialValues={editing === 'new' ? {} : editing}
              submitLabel={editing === 'new' ? 'Ajouter la moto' : 'Enregistrer'}
              onSubmit={handleSubmit}
              onCancel={() => setEditing(null)}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="filter-status">Statut</Label>
          <select id="filter-status" className={SELECT_CLASS} value={filters.status} onChange={(event) => setFilter('status', event.target.value)}>
            <option value="">Tous</option>
            {Object.entries(STATUSES).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="filter-published">Catalogue</Label>
          <select id="filter-published" className={SELECT_CLASS} value={filters.isPublished} onChange={(event) => setFilter('isPublished', event.target.value)}>
            <option value="">Toutes</option>
            <option value="true">Publiées</option>
            <option value="false">Non publiées</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="filter-brand">Marque</Label>
          <select id="filter-brand" className={SELECT_CLASS} value={filters.brand} onChange={(event) => setFilter('brand', event.target.value)}>
            <option value="">Toutes</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DataTable
        endpoint="/admin/motorcycles"
        columns={columns}
        params={filters}
        searchable
        searchPlaceholder="Rechercher un modèle ou une marque…"
        defaultSort="model"
        emptyMessage="Aucune moto pour ces filtres."
        refreshKey={refreshKey}
        actions={(motorcycle) => (
          <>
            <Button size="sm" variant="outline" onClick={() => openForm(motorcycle)}>
              Modifier
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to={`/admin/motorcycles/${motorcycle.id}/maintenances`}>Entretiens</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to={`/admin/motorcycles/${motorcycle.id}/usage-logs`}>États des lieux</Link>
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setToDelete(motorcycle)}>
              Supprimer
            </Button>
          </>
        )}
      />

      <ConfirmModal
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Supprimer la ${toDelete?.Brand?.name ?? ''} ${toDelete?.model ?? ''} ?`}
        description="Impossible si la moto a déjà été réservée : passez-la plutôt en « Retirée ». Cette action est définitive."
        confirmLabel="Supprimer"
        pendingLabel="Suppression…"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </section>
  )
}
