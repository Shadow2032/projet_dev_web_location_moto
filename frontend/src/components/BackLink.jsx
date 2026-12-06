import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Bouton de retour vers la page parente, en haut à gauche des pages de détail et d'administration.
// -mt-4 le remonte un peu, mb-8 l'éloigne du titre (elle remplace l'espacement space-y de la page)
export default function BackLink({ to, children }) {
  return (
    <Button variant="outline" size="sm" asChild className="-mt-4 mb-8 w-fit">
      <Link to={to}>
        <ArrowLeft />
        {children}
      </Link>
    </Button>
  )
}
