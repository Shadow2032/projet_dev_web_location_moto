import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

const labels = {
  checking: 'Vérification de l’API…',
  online: 'API connectée',
  offline: 'API injoignable',
}

// Petit indicateur qui appelle GET /api/health au chargement :
// il prouve que le front et le back communiquent (URL de l'API et CORS corrects).
export default function ApiStatus() {
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    apiFetch('/health')
      .then(() => setStatus('online'))
      .catch(() => setStatus('offline'))
  }, [])

  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <span
        className={cn(
          'size-2 rounded-full',
          status === 'online' && 'bg-green-500',
          status === 'offline' && 'bg-destructive',
          status === 'checking' && 'bg-muted-foreground animate-pulse',
        )}
      />
      {labels[status]}
    </p>
  )
}
