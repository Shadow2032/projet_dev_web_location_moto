import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ConfirmModal from '@/components/ConfirmModal'
import FormBuilder from '@/components/FormBuilder'
import { apiFetch } from '@/lib/api'

// Config du formulaire : mêmes règles que le modèle Brand du back (qui revérifie de toute façon)
const BRAND_FIELDS = [
  { name: 'name', label: 'Nom', required: true, maxLength: 255, placeholder: 'Ducati' },
  { name: 'country', label: 'Pays', required: true, maxLength: 255, placeholder: 'Italie' },
  { name: 'logoUrl', label: 'Logo (adresse de l’image)', type: 'url', fullWidth: true, placeholder: 'https://…', help: 'Facultatif' },
]

export default function AdminBrands() {
  const [brands, setBrands] = useState([])
  const [loadError, setLoadError] = useState('')
  // Incrémenté après chaque changement pour recharger la liste ; la liste est « à jour » quand loadedKey le rattrape
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(null)
  // null = formulaire fermé, 'new' = création, sinon la marque en cours de modification
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let ignore = false
    apiFetch('/brands')
      .then((data) => {
        if (ignore) return
        setBrands(data)
        setLoadError('')
      })
      .catch((error) => {
        if (!ignore) setLoadError(error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      })
      .finally(() => {
        if (!ignore) setLoadedKey(refreshKey)
      })
    return () => {
      ignore = true
    }
  }, [refreshKey])

  function openForm(brand) {
    setEditing(brand)
    setNotice('')
  }

  // Les erreurs 422 / 409 de l'API remontent au FormBuilder, qui les affiche sous les champs
  async function handleSubmit(values) {
    if (editing === 'new') {
      const brand = await apiFetch('/brands', { method: 'POST', body: values })
      setNotice(`Marque « ${brand.name} » créée`)
    } else {
      const brand = await apiFetch(`/brands/${editing.id}`, { method: 'PUT', body: values })
      setNotice(`Marque « ${brand.name} » modifiée`)
    }
    // Dans les deux cas, la liste est rechargée
    setRefreshKey((key) => key + 1)
    setEditing(null)
  }

  // Une marque qui a encore des motos répond 409 : la ConfirmModal affiche le message et reste ouverte
  async function handleDelete() {
    await apiFetch(`/brands/${toDelete.id}`, { method: 'DELETE' })
    setNotice(`Marque « ${toDelete.name} » supprimée`)
    setRefreshKey((key) => key + 1)
  }

  return (
    <section className="space-y-6">
      <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
        ← Administration
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Marques</h1>
        {editing === null && <Button onClick={() => openForm('new')}>Nouvelle marque</Button>}
      </div>

      {notice && <p className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">{notice}</p>}

      {editing !== null && (
        <Card>
          <CardHeader>
            <CardTitle>{editing === 'new' ? 'Nouvelle marque' : `Modifier ${editing.name}`}</CardTitle>
          </CardHeader>
          <CardContent>
            {/* key : un nouveau formulaire (valeurs et erreurs remises à zéro) pour chaque marque ouverte */}
            <FormBuilder
              key={editing === 'new' ? 'new' : editing.id}
              fields={BRAND_FIELDS}
              initialValues={editing === 'new' ? {} : editing}
              submitLabel={editing === 'new' ? 'Créer la marque' : 'Enregistrer'}
              onSubmit={handleSubmit}
              onCancel={() => setEditing(null)}
            />
          </CardContent>
        </Card>
      )}

      {loadError ? (
        <p role="alert" className="text-destructive">{loadError}</p>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Logo</TableHead>
                <TableHead>Nom</TableHead>
                <TableHead>Pays</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadedKey === null ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground">Chargement…</TableCell>
                </TableRow>
              ) : brands.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground">Aucune marque</TableCell>
                </TableRow>
              ) : (
                brands.map((brand) => (
                  <TableRow key={brand.id}>
                    <TableCell>
                      {brand.logoUrl ? <img src={brand.logoUrl} alt="" className="size-8 rounded object-contain" /> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="font-medium">{brand.name}</TableCell>
                    <TableCell>{brand.country}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button size="sm" variant="outline" onClick={() => openForm(brand)}>
                        Modifier
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setToDelete(brand)}>
                        Supprimer
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmModal
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Supprimer la marque ${toDelete?.name ?? ''} ?`}
        description="Impossible si des motos y sont encore rattachées. Cette action est définitive."
        confirmLabel="Supprimer"
        pendingLabel="Suppression…"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </section>
  )
}
