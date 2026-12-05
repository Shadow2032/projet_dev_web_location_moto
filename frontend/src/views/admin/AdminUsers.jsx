import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import ConfirmModal from '@/components/ConfirmModal'
import DataTable from '@/components/DataTable'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/api'
import { formatDate } from '@/lib/reservations'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

const ROLE_FILTERS = [
  { value: '', label: 'Tous' },
  { value: 'USER', label: 'Clients' },
  { value: 'ADMIN', label: 'Administrateurs' },
]

const ROLE_BADGES = {
  USER: { label: 'Client', className: 'border-border bg-muted text-muted-foreground' },
  ADMIN: { label: 'Admin', className: 'border-primary/40 bg-primary/10 text-primary' },
}

const COLUMNS = [
  {
    key: 'lastName',
    label: 'Nom',
    sortable: true,
    render: (user) => (
      <span className="font-medium">
        {user.firstName} {user.lastName}
      </span>
    ),
  },
  { key: 'email', label: 'Email', sortable: true },
  {
    key: 'role',
    label: 'Rôle',
    sortable: true,
    render: ({ role }) => {
      const badge = ROLE_BADGES[role] ?? { label: role, className: '' }
      return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>{badge.label}</span>
    },
  },
  {
    key: 'licenseDate',
    label: 'Permis depuis',
    render: ({ licenseDate }) => (licenseDate ? formatDate(licenseDate) : <span className="text-muted-foreground">—</span>),
  },
  { key: 'createdAt', label: 'Inscrit le', sortable: true, render: ({ createdAt }) => new Date(createdAt).toLocaleDateString('fr-FR') },
]

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [role, setRole] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [notice, setNotice] = useState('')
  // L'utilisateur dont on va changer le rôle (null = modale fermée)
  const [target, setTarget] = useState(null)
  const newRole = target?.role === 'ADMIN' ? 'USER' : 'ADMIN'

  // Appelé par la ConfirmModal : en cas d'erreur (ex. 409), elle affiche le message et reste ouverte
  async function handleRoleChange() {
    const updated = await apiFetch(`/users/${target.id}/role`, { method: 'PATCH', body: { role: newRole } })
    setNotice(`${updated.firstName} ${updated.lastName} est maintenant ${updated.role === 'ADMIN' ? 'administrateur' : 'client'}`)
    setRefreshKey((key) => key + 1)
  }

  return (
    <section className="space-y-6">
      <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
        ← Administration
      </Link>
      <h1 className="text-3xl font-semibold">Utilisateurs</h1>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="role">Rôle</Label>
        <select id="role" className={SELECT_CLASS} value={role} onChange={(event) => setRole(event.target.value)}>
          {ROLE_FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <p role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      <DataTable
        endpoint="/users"
        columns={COLUMNS}
        params={{ role }}
        searchable
        searchPlaceholder="Rechercher un nom ou un email…"
        defaultSort="lastName"
        emptyMessage="Aucun utilisateur."
        refreshKey={refreshKey}
        // Pas de bouton sur sa propre ligne : un admin ne peut pas se retirer ses droits (le back répond 409)
        actions={(user) =>
          user.id !== me.id ? (
            <Button
              size="sm"
              variant={user.role === 'ADMIN' ? 'destructive' : 'outline'}
              onClick={() => {
                setNotice('')
                setTarget(user)
              }}
            >
              {user.role === 'ADMIN' ? 'Repasser client' : 'Passer admin'}
            </Button>
          ) : null
        }
      />

      <ConfirmModal
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={newRole === 'ADMIN' ? 'Donner les droits d’administrateur ?' : 'Retirer les droits d’administrateur ?'}
        description={
          target
            ? newRole === 'ADMIN'
              ? `${target.firstName} ${target.lastName} pourra gérer le catalogue, les réservations et les autres utilisateurs.`
              : `${target.firstName} ${target.lastName} redeviendra un simple client.`
            : ''
        }
        confirmLabel={newRole === 'ADMIN' ? 'Passer admin' : 'Repasser client'}
        pendingLabel="Enregistrement…"
        variant={newRole === 'ADMIN' ? 'default' : 'destructive'}
        onConfirm={handleRoleChange}
      />
    </section>
  )
}
