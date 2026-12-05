import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import ConfirmModal from '@/components/ConfirmModal'
import DataTable from '@/components/DataTable'
import ReservationStatusBadge from '@/components/ReservationStatusBadge'
import { apiFetch } from '@/lib/api'
import { formatDate, formatPrice } from '@/lib/reservations'

const SELECT_CLASS =
  'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground'

// Filtre par statut ; l'API accepte plusieurs statuts séparés par des virgules
const STATUS_FILTERS = [
  { value: 'PENDING', label: 'En attente (à traiter)' },
  { value: 'CONFIRMED,ONGOING', label: 'Confirmées et en cours' },
  { value: 'COMPLETED', label: 'Terminées' },
  { value: 'CANCELLED,REJECTED', label: 'Annulées et refusées' },
  { value: '', label: 'Toutes' },
]

// Même règle que le back : permis A depuis au moins 3 ans pour une moto de plus de 900 cm³
const BIG_ENGINE_CC = 900
const MIN_LICENSE_YEARS = 3

function licenseWarning(reservation) {
  const { User: user, Motorcycle: motorcycle } = reservation
  if (!user.licenseDate) return 'Permis non renseigné'
  if (motorcycle.engineCc <= BIG_ENGINE_CC) return null
  const limit = new Date()
  limit.setUTCFullYear(limit.getUTCFullYear() - MIN_LICENSE_YEARS)
  return user.licenseDate > limit.toISOString().slice(0, 10) ? `Permis de moins de ${MIN_LICENSE_YEARS} ans` : null
}

const COLUMNS = [
  {
    key: 'client',
    label: 'Client',
    render: ({ User: user }) => (
      <div>
        <p className="font-medium">
          {user.firstName} {user.lastName}
        </p>
        <p className="text-xs text-muted-foreground">{user.email}</p>
      </div>
    ),
  },
  {
    key: 'motorcycle',
    label: 'Moto',
    render: (reservation) => {
      const warning = licenseWarning(reservation)
      return (
        <div>
          <p>
            {reservation.Motorcycle.Brand?.name} {reservation.Motorcycle.model}
          </p>
          {warning && <p className="text-xs text-amber-400">⚠ {warning}</p>}
        </div>
      )
    },
  },
  {
    key: 'startDate',
    label: 'Dates',
    sortable: true,
    render: ({ startDate, endDate }) => `${formatDate(startDate)} → ${formatDate(endDate)}`,
  },
  { key: 'totalPrice', label: 'Prix', sortable: true, render: ({ totalPrice }) => formatPrice(totalPrice) },
  { key: 'status', label: 'Statut', sortable: true, render: ({ status }) => <ReservationStatusBadge status={status} /> },
  { key: 'createdAt', label: 'Demandée le', sortable: true, render: ({ createdAt }) => new Date(createdAt).toLocaleDateString('fr-FR') },
]

// Actions qui demandent une confirmation : refuser une demande, annuler une réservation confirmée
const CONFIRMABLE = {
  REJECTED: { title: 'Refuser cette demande ?', confirmLabel: 'Refuser', pendingLabel: 'Refus…', done: 'refusée' },
  CANCELLED: { title: 'Annuler cette réservation ?', confirmLabel: 'Annuler la réservation', pendingLabel: 'Annulation…', done: 'annulée' },
}

function describe(reservation) {
  const { User: user, Motorcycle: motorcycle } = reservation
  return `${user.firstName} ${user.lastName} — ${motorcycle.Brand?.name ?? ''} ${motorcycle.model}, du ${formatDate(reservation.startDate)} au ${formatDate(reservation.endDate)}`
}

export default function AdminReservations() {
  const [status, setStatus] = useState('PENDING')
  const [refreshKey, setRefreshKey] = useState(0)
  const [notice, setNotice] = useState(null)
  // { reservation, status } : l'action en attente de confirmation dans la modale
  const [pendingAction, setPendingAction] = useState(null)
  const [confirmingId, setConfirmingId] = useState(null)

  async function changeStatus(reservation, newStatus) {
    await apiFetch(`/admin/reservations/${reservation.id}/status`, { method: 'PATCH', body: { status: newStatus } })
    setRefreshKey((key) => key + 1)
  }

  // Confirmer n'est pas destructif : pas de modale. Une erreur (409 : moto indisponible, date passée) s'affiche en haut
  async function handleConfirm(reservation) {
    setConfirmingId(reservation.id)
    setNotice(null)
    try {
      await changeStatus(reservation, 'CONFIRMED')
      setNotice({ type: 'success', text: `Réservation confirmée : ${describe(reservation)}` })
    } catch (error) {
      setNotice({ type: 'error', text: error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard' })
    } finally {
      setConfirmingId(null)
    }
  }

  // Appelé par la ConfirmModal : en cas d'erreur, elle affiche le message et reste ouverte
  async function handleConfirmedAction() {
    const { reservation, status: newStatus } = pendingAction
    await changeStatus(reservation, newStatus)
    setNotice({ type: 'success', text: `Réservation ${CONFIRMABLE[newStatus].done} : ${describe(reservation)}` })
  }

  function askFor(reservation, newStatus) {
    setNotice(null)
    setPendingAction({ reservation, status: newStatus })
  }

  const modal = pendingAction ? CONFIRMABLE[pendingAction.status] : null

  return (
    <section className="space-y-6">
      <Link to="/admin" className="text-sm text-muted-foreground hover:text-foreground">
        ← Administration
      </Link>
      <h1 className="text-3xl font-semibold">Réservations</h1>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="status">Statut</Label>
        <select id="status" className={SELECT_CLASS} value={status} onChange={(event) => setStatus(event.target.value)}>
          {STATUS_FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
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

      <DataTable
        endpoint="/admin/reservations"
        columns={COLUMNS}
        params={{ status }}
        searchable
        searchPlaceholder="Rechercher un client ou une moto…"
        defaultSort="startDate"
        emptyMessage="Aucune réservation pour ce filtre."
        refreshKey={refreshKey}
        actions={(reservation) => {
          if (reservation.status === 'PENDING') {
            return (
              <>
                <Button size="sm" onClick={() => handleConfirm(reservation)} disabled={confirmingId === reservation.id}>
                  {confirmingId === reservation.id ? 'Confirmation…' : 'Confirmer'}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => askFor(reservation, 'CANCELLED')}>
                  Refuser
                </Button>
              </>
            )
          }
          if (reservation.status === 'CONFIRMED') {
            return (
              <Button size="sm" variant="destructive" onClick={() => askFor(reservation, 'CANCELLED')}>
                Annuler
              </Button>
            )
          }
          return null
        }}
      />

      <ConfirmModal
        open={pendingAction !== null}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={modal?.title}
        description={pendingAction ? `${describe(pendingAction.reservation)}. Le client verra ce changement dans « Mes réservations ».` : ''}
        confirmLabel={modal?.confirmLabel}
        pendingLabel={modal?.pendingLabel}
        cancelLabel="Retour"
        variant="destructive"
        onConfirm={handleConfirmedAction}
      />
    </section>
  )
}
