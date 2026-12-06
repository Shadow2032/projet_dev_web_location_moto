import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import ApiStatus from '@/components/ApiStatus'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

// Mosaïque de l'accueil, autour du message de bienvenue (grille de 4 colonnes × 4 lignes sur ordinateur) :
//   Monster+    | Panigale (large)           | GS (haute)
//   Super Duke  | message de bienvenue (2×2) |
//   (haute)     |                            | Brutale
//   Road Glide (large)       | Street Triple  | Multistrada
// place = position sur ordinateur ; sur téléphone (2 colonnes), le message passe en premier et les photos suivent.
// Les photos sont décoratives : pas de lien, seul le bouton mène au catalogue
const PHOTOS = [
  { src: '/images/monster-1.jpg', label: 'Ducati Monster+', place: 'md:col-start-1 md:row-start-1' },
  { src: '/images/panigale-1.jpg', label: 'Ducati Panigale V4 R', place: 'col-span-2 md:col-start-2 md:row-start-1' },
  { src: '/images/gs-1.jpg', label: 'BMW R 1300 GS', place: 'row-span-2 md:col-start-4 md:row-start-1' },
  { src: '/images/superduke-1.jpg', label: 'KTM 1290 Super Duke R', place: 'row-span-2 md:col-start-1 md:row-start-2' },
  { src: '/images/brutale-1.jpg', label: 'MV Agusta Brutale 1000 RS', place: 'md:col-start-4 md:row-start-3' },
  { src: '/images/roadglide-1.jpg', label: 'Harley-Davidson Road Glide', place: 'col-span-2 md:col-start-1 md:row-start-4' },
  { src: '/images/streettriple-1.jpg', label: 'Triumph Street Triple R', place: 'md:col-start-3 md:row-start-4' },
  { src: '/images/multistrada-1.jpg', label: 'Ducati Multistrada 950 S', place: 'md:col-start-4 md:row-start-4' },
]

export default function Home() {
  const { user } = useAuth()

  return (
    <section className="grid grid-flow-dense auto-rows-[9rem] grid-cols-2 gap-3 py-8 sm:auto-rows-[11rem] md:grid-cols-4">
      {/* Message de bienvenue : au centre de la mosaïque sur ordinateur, en haut sur téléphone */}
      <div className="col-span-2 row-span-3 flex flex-col items-center justify-center gap-5 rounded-2xl border bg-card px-6 text-center sm:row-span-2 md:col-start-2 md:row-start-2">
        <h1 className="text-5xl font-semibold tracking-tight">
          Moto<span className="text-primary">Luxe</span>
        </h1>
        {/* Message d'accueil personnalisé, seulement pour un utilisateur connecté */}
        {user && (
          <p className="text-xl">
            Bonjour <span className="text-primary">{user.firstName}</span>, réservez une moto dès maintenant
          </p>
        )}
        <p className="max-w-md text-muted-foreground">
          Location de motos de luxe : Ducati, MV Agusta, BMW, Harley-Davidson, Triumph…
        </p>
        <Button size="lg" asChild>
          <Link to="/catalog">Voir le catalogue</Link>
        </Button>
        <ApiStatus />
      </div>

      {PHOTOS.map((photo) => (
        <div key={photo.src} className={cn('relative overflow-hidden rounded-2xl border bg-muted/30', photo.place)}>
          <img src={photo.src} alt={photo.label} className="size-full object-cover" />
          {/* Dégradé sous le nom, pour qu'il reste lisible sur une photo claire */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-8">
            <p className="text-sm font-medium text-white">{photo.label}</p>
          </div>
        </div>
      ))}
    </section>
  )
}
