import { useEffect, useState } from 'react'
import { Bike } from 'lucide-react'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { cn } from '@/lib/utils'

// Galerie de la fiche moto : les photos défilent avec les flèches (ou les touches ← →),
// et les vignettes en dessous permettent d'aller directement à une photo
export default function MotorcycleGallery({ images, alt }) {
  // api : objet fourni par le Carousel pour le piloter (aller à une photo, savoir laquelle est affichée)
  const [api, setApi] = useState(null)
  const [current, setCurrent] = useState(0)

  // À chaque changement de photo, on retient son numéro pour le compteur et la vignette active
  useEffect(() => {
    if (!api) return
    const onSelect = () => setCurrent(api.selectedScrollSnap())
    api.on('select', onSelect)
    return () => {
      api.off('select', onSelect)
    }
  }, [api])

  // Pas encore de photo : un emplacement neutre
  if (images.length === 0) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-xl border bg-muted/30">
        <Bike className="size-16 text-muted-foreground/40" />
      </div>
    )
  }

  const several = images.length > 1

  return (
    <div className="space-y-3">
      {/* loop : après la dernière photo, on revient à la première */}
      <Carousel setApi={setApi} opts={{ loop: true }} className="overflow-hidden rounded-xl border bg-black/40">
        <CarouselContent>
          {images.map((image, index) => (
            <CarouselItem key={image}>
              {/* object-contain : la photo entière reste visible, qu'elle soit en largeur ou en hauteur */}
              <img src={image} alt={`${alt}, photo ${index + 1}`} className="aspect-video w-full object-contain" />
            </CarouselItem>
          ))}
        </CarouselContent>
        {several && (
          <>
            <CarouselPrevious className="left-3" aria-label="Photo précédente" />
            <CarouselNext className="right-3" aria-label="Photo suivante" />
            <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">
              {current + 1} / {images.length}
            </span>
          </>
        )}
      </Carousel>

      {several && (
        <div className="flex gap-2">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => api?.scrollTo(index)}
              aria-label={`Afficher la photo ${index + 1}`}
              aria-current={index === current}
              className={cn(
                'overflow-hidden rounded-md border-2 transition-opacity',
                index === current ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100',
              )}
            >
              <img src={image} alt="" className="h-14 w-20 object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
