import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bike } from 'lucide-react'
import DataTable from '@/components/DataTable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/api'

const CATEGORIES = { SPORT: 'Sportive', ROADSTER: 'Roadster', TOURING: 'Routière', CUSTOM: 'Custom', ADVENTURE: 'Trail' }
const STATUSES = {
  AVAILABLE: { label: 'Disponible', className: 'text-emerald-400' },
  MAINTENANCE: { label: 'En maintenance', className: 'text-amber-400' },
  RETIRED: { label: 'Retirée', className: 'text-muted-foreground' },
}
// La liste déroulante d'un <select> est dessinée par le navigateur : color-scheme dark la passe en thème sombre,
// et les <option> reprennent les couleurs des menus shadcn (sinon texte clair sur fond blanc, illisible)
const SELECT_CLASS =
  'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

function formatPrice(value) {
  return `${Number(value).toLocaleString('fr-FR')} €`
}

const COLUMNS = [
  {
    key: 'model',
    label: 'Moto',
    sortable: true,
    // Miniature (imageUrl) à gauche du nom ; sans photo, une icône à la même taille pour garder les lignes alignées
    render: (motorcycle) => (
      <div className="flex items-center gap-3">
        {motorcycle.imageUrl ? (
          <img src={motorcycle.imageUrl} alt="" className="h-14 w-20 shrink-0 rounded-md object-cover" />
        ) : (
          <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-md border bg-muted/30">
            <Bike className="size-6 text-muted-foreground/40" />
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground">{motorcycle.Brand?.name}</p>
          <p className="font-medium">{motorcycle.model}</p>
        </div>
      </div>
    ),
  },
  { key: 'category', label: 'Catégorie', render: (motorcycle) => CATEGORIES[motorcycle.category] ?? motorcycle.category },
  { key: 'year', label: 'Année', sortable: true },
  { key: 'engineCc', label: 'Cylindrée', sortable: true, render: (motorcycle) => `${motorcycle.engineCc} cm³` },
  { key: 'horsepower', label: 'Puissance', sortable: true, render: (motorcycle) => `${motorcycle.horsepower} ch` },
  {
    key: 'dailyPrice',
    label: 'Prix / jour',
    sortable: true,
    render: (motorcycle) => <span className="font-semibold text-foreground">{formatPrice(motorcycle.dailyPrice)}</span>,
  },
  {
    key: 'status',
    label: 'État',
    render: (motorcycle) => {
      const { label, className } = STATUSES[motorcycle.status] ?? { label: motorcycle.status, className: '' }
      return <span className={className}>{label}</span>
    },
  },
]

export default function Catalog() {
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [brands, setBrands] = useState([])
  const [brand, setBrand] = useState('')
  const [category, setCategory] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [actionError, setActionError] = useState('')

  // Liste des marques pour le filtre (route publique, chargée une seule fois)
  useEffect(() => {
    apiFetch('/brands')
      .then(setBrands)
      .catch(() => setBrands([]))
  }, [])

  // La période n'est envoyée que complète et dans le bon ordre : sinon l'API répondrait 400
  const hasPeriod = availableFrom && availableTo && availableTo > availableFrom
  const params = {
    brand,
    category,
    minPrice,
    maxPrice,
    available_from: hasPeriod ? availableFrom : '',
    available_to: hasPeriod ? availableTo : '',
  }

  function resetFilters() {
    setBrand('')
    setCategory('')
    setMinPrice('')
    setMaxPrice('')
    setAvailableFrom('')
    setAvailableTo('')
  }

  // Admin uniquement : mettre une moto en maintenance ou la remettre en location (le back vérifie le rôle)
  async function toggleMaintenance(motorcycle) {
    setActionError('')
    try {
      const status = motorcycle.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE'
      await apiFetch(`/motorcycles/${motorcycle.id}/status`, { method: 'PATCH', body: { status } })
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setActionError(error.message)
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Catalogue</h1>
        <p className="text-muted-foreground">Choisissez votre moto, puis cliquez dessus pour voir sa fiche et la réserver.</p>
      </div>

      <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="brand">Marque</Label>
          <select id="brand" className={SELECT_CLASS} value={brand} onChange={(event) => setBrand(event.target.value)}>
            <option value="">Toutes</option>
            {brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Catégorie</Label>
          <select id="category" className={SELECT_CLASS} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Toutes</option>
            {Object.entries(CATEGORIES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="minPrice">Prix min. / jour</Label>
          <Input id="minPrice" type="number" min="0" step="10" placeholder="€" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="maxPrice">Prix max. / jour</Label>
          <Input id="maxPrice" type="number" min="0" step="10" placeholder="€" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="availableFrom">Disponible du</Label>
          <Input id="availableFrom" type="date" value={availableFrom} onChange={(event) => setAvailableFrom(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="availableTo">au</Label>
          <Input id="availableTo" type="date" min={availableFrom || undefined} value={availableTo} onChange={(event) => setAvailableTo(event.target.value)} />
        </div>
        <div className="flex items-end sm:col-span-2">
          <Button variant="outline" onClick={resetFilters}>
            Réinitialiser les filtres
          </Button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {actionError}
        </p>
      )}

      <DataTable
        endpoint="/motorcycles"
        columns={COLUMNS}
        params={params}
        searchable
        searchPlaceholder="Rechercher un modèle ou une marque…"
        defaultSort="model"
        itemsPerPage={8}
        emptyMessage="Aucune moto ne correspond à ces critères."
        refreshKey={refreshKey}
        onRowClick={(motorcycle) => navigate(`/motorcycles/${motorcycle.id}`)}
        actions={
          isAdmin
            ? (motorcycle) => (
                <Button variant="outline" size="sm" onClick={() => toggleMaintenance(motorcycle)}>
                  {motorcycle.status === 'MAINTENANCE' ? 'Remettre en location' : 'Mettre en maintenance'}
                </Button>
              )
            : undefined
        }
      />
    </section>
  )
}
