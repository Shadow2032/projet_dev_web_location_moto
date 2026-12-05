import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { apiFetch } from '@/lib/api'

const SEARCH_DELAY_MS = 300

// Tableau générique branché sur une route de listing de l'API (réponse { data, total }) :
// pagination, tri et recherche sont faits par le serveur, le tableau n'envoie que page, itemsPerPage, sort et search.
//
// Exemple :
//   <DataTable
//     endpoint="/motorcycles"
//     columns={[
//       { key: 'model', label: 'Modèle', sortable: true },
//       { key: 'dailyPrice', label: 'Prix / jour', sortable: true, render: (moto) => `${moto.dailyPrice} €` },
//     ]}
//     params={{ category }}                  // filtres en plus, gérés par la page
//     searchable                             // champ de recherche (paramètre search)
//     defaultSort="model"                    // "-champ" pour l'ordre décroissant, comme l'API
//     actions={isAdmin ? (moto) => <Button>Supprimer</Button> : undefined}   // colonne d'actions selon le rôle
//   />
export default function DataTable({
  endpoint,
  columns,
  params,
  searchable = false,
  searchPlaceholder = 'Rechercher…',
  defaultSort = '',
  itemsPerPage = 10,
  actions,
  onRowClick,
  emptyMessage = 'Aucun résultat.',
  refreshKey = 0,
}) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState(defaultSort)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [result, setResult] = useState({ query: null, data: [], total: 0, error: '' })

  // Les filtres de la page ont changé : on revient à la page 1 (mise à jour pendant le rendu, recommandée par React)
  const paramsKey = JSON.stringify(params ?? {})
  const [previousParamsKey, setPreviousParamsKey] = useState(paramsKey)
  if (paramsKey !== previousParamsKey) {
    setPreviousParamsKey(paramsKey)
    setPage(1)
  }

  // Paramètres de l'URL : les valeurs vides ne sont pas envoyées (l'API refuserait un filtre vide)
  const searchParams = new URLSearchParams({ page, itemsPerPage })
  if (sort) searchParams.set('sort', sort)
  if (search) searchParams.set('search', search)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') searchParams.set(key, value)
  }
  const query = `${endpoint}?${searchParams}`

  // Chargement : tant que la réponse affichée ne correspond pas à la requête en cours
  const isLoading = result.query !== `${query}#${refreshKey}`

  useEffect(() => {
    let ignore = false // une réponse arrivée après une requête plus récente est ignorée
    const key = `${query}#${refreshKey}`
    apiFetch(query)
      .then(({ data, total }) => {
        if (!ignore) setResult({ query: key, data, total, error: '' })
      })
      .catch((error) => {
        if (!ignore) {
          const message = error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard'
          setResult({ query: key, data: [], total: 0, error: message })
        }
      })
    return () => {
      ignore = true
    }
  }, [query, refreshKey])

  // Recherche : on attend que l'utilisateur ait fini de taper avant d'interroger l'API
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Clic sur un en-tête triable : croissant, puis décroissant
  function toggleSort(key) {
    setSort(sort === key ? `-${key}` : key)
    setPage(1)
  }

  const pageCount = Math.max(Math.ceil(result.total / itemsPerPage), 1)
  const first = result.total === 0 ? 0 : (page - 1) * itemsPerPage + 1
  const last = Math.min(page * itemsPerPage, result.total)
  const columnCount = columns.length + (actions ? 1 : 0)

  return (
    <div className="space-y-4">
      {searchable && (
        <div className="relative max-w-sm">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            className="pl-8"
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            value={searchInput}
            onChange={(event) => setSearchInput(event.currentTarget.value)}
          />
        </div>
      )}

      {result.error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {result.error}
        </p>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} className={column.className}>
                  {column.sortable ? (
                    <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort(column.key)}>
                      {column.label}
                      <SortIcon sort={sort} columnKey={column.key} />
                    </button>
                  ) : (
                    column.label
                  )}
                </TableHead>
              ))}
              {actions && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>

          <TableBody className={isLoading ? 'opacity-50' : undefined}>
            {result.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="py-8 text-center text-muted-foreground">
                  {isLoading ? 'Chargement…' : emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              result.data.map((row) => (
                <TableRow
                  key={row.id}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((column) => (
                    <TableCell key={column.key} className={column.className}>
                      {column.render ? column.render(row) : row[column.key]}
                    </TableCell>
                  ))}
                  {actions && (
                    // stopPropagation : un clic sur un bouton d'action ne déclenche pas onRowClick
                    <TableCell className="text-right" onClick={(event) => event.stopPropagation()}>
                      <div className="flex justify-end gap-2">{actions(row)}</div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
        <span>{result.total === 0 ? '0 résultat' : `${first}–${last} sur ${result.total}`}</span>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1 || isLoading} onClick={() => setPage(page - 1)}>
            Précédent
          </Button>
          <span>
            Page {page} / {pageCount}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pageCount || isLoading} onClick={() => setPage(page + 1)}>
            Suivant
          </Button>
        </div>
      </div>
    </div>
  )
}

function SortIcon({ sort, columnKey }) {
  if (sort === columnKey) return <ArrowUp className="size-3.5" />
  if (sort === `-${columnKey}`) return <ArrowDown className="size-3.5" />
  return <ArrowUpDown className="size-3.5 opacity-40" />
}
