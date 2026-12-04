import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

// Affichée pour toute URL qui ne correspond à aucune route (route "*" dans App.jsx)
export default function NotFound() {
  return (
    <section className="flex flex-col items-center gap-4 py-16 text-center">
      <p className="text-6xl font-semibold text-primary">404</p>
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="text-muted-foreground">Cette page n’existe pas ou a été déplacée.</p>
      <Button variant="outline" asChild>
        <Link to="/">Retour à l’accueil</Link>
      </Button>
    </section>
  )
}
