import { Link } from 'react-router'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// Pages de gestion : une carte par page admin (les statistiques arrivent avec la partie C au Sprint 2)
const ADMIN_PAGES = [
  { to: '/admin/reservations', title: 'Réservations', description: 'Confirmer ou refuser les demandes des clients' },
  { to: '/admin/motorcycles', title: 'Motos', description: 'Ajouter, modifier, publier ou retirer une moto' },
  { to: '/admin/brands', title: 'Marques', description: 'Ajouter, modifier ou supprimer une marque' },
  { to: '/admin/users', title: 'Utilisateurs', description: 'Consulter les comptes et gérer les droits d’administrateur' },
]

export default function Dashboard() {
  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-semibold">Administration</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ADMIN_PAGES.map((page) => (
          <Link key={page.to} to={page.to} className="rounded-xl transition-colors hover:bg-muted/40">
            <Card className="h-full bg-transparent">
              <CardHeader>
                <CardTitle>{page.title}</CardTitle>
                <CardDescription>{page.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}
