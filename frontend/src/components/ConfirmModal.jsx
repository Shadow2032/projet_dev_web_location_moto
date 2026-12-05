import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Contrôlée par le parent (open + onOpenChange). onConfirm peut être async : la modale se ferme s'il réussit,
// et affiche le message de l'erreur s'il échoue (ex. ApiError 409)
export default function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  pendingLabel = 'Patientez…',
  variant = 'default',
  onConfirm,
}) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')
  const [wasOpen, setWasOpen] = useState(open)

  // À chaque ouverture, on repart sans le message d'erreur de la fois précédente
  // (mis à jour pendant le rendu plutôt que dans un useEffect, comme le recommande React)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setError('')
  }

  // Échap, clic à côté ou « Annuler » : ignorés tant que l'action est en cours
  function handleOpenChange(nextOpen) {
    if (!isPending) onOpenChange(nextOpen)
  }

  async function handleConfirm() {
    setIsPending(true)
    setError('')
    try {
      await onConfirm?.()
      onOpenChange(false)
    } catch (err) {
      setError(err?.status ? err.message : 'Impossible de joindre le serveur, réessayez plus tard')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>

        {children}

        {error && (
          <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
          {/* Un Button simple et non AlertDialogAction : Action fermerait la modale avant la fin de l'appel à l'API */}
          <Button variant={variant} onClick={handleConfirm} disabled={isPending}>
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
