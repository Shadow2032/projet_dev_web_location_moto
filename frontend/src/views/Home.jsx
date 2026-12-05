import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import ApiStatus from '@/components/ApiStatus'
import { useAuth } from '@/contexts/AuthContext'

export default function Home() {
  const { user } = useAuth()

  return (
    <section className="flex flex-col items-center gap-6 py-16 text-center">
      <h1 className="text-5xl font-semibold tracking-tight">
        Moto<span className="text-primary">Luxe</span>
      </h1>
      {/* Message d'accueil personnalisé, seulement pour un utilisateur connecté */}
      {user && (
        <p className="text-2xl">
          Bonjour <span className="text-primary">{user.firstName}</span>, réservez une moto dès maintenant
        </p>
      )}
      <p className="max-w-xl text-muted-foreground">
        Location de motos de luxe : Ducati, MV Agusta, BMW, Harley-Davidson, Triumph…
      </p>
      <Button size="lg" asChild>
        <Link to="/catalog">Voir le catalogue</Link>
      </Button>
      <ApiStatus />
    </section>
  )
}
