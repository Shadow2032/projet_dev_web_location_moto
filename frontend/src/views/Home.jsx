import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import ApiStatus from '@/components/ApiStatus'

export default function Home() {
  return (
    <section className="flex flex-col items-center gap-6 py-16 text-center">
      <h1 className="text-5xl font-semibold tracking-tight">
        Moto<span className="text-primary">Luxe</span>
      </h1>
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
