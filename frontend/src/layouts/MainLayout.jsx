import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

// Liens de la barre de navigation : ajouter une entrée ici pour une nouvelle page.
// roles : liens affichés seulement à ces rôles (absent = visible par tous)
const navLinks = [
  { to: '/', label: 'Accueil' },
  { to: '/catalog', label: 'Catalogue' },
  { to: '/reservations', label: 'Mes réservations', roles: ['USER', 'ADMIN'] },
  { to: '/admin', label: 'Administration', roles: ['ADMIN'] },
]

// Mise en page commune à toutes les pages : en-tête en haut, page courante en dessous.
export default function MainLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link to="/" className="text-2xl font-semibold tracking-tight">
            Moto<span className="text-primary">Luxe</span>
          </Link>

          <nav className="flex items-center gap-6">
            {navLinks.filter((link) => !link.roles || link.roles.includes(user?.role)).map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                // NavLink indique si son lien correspond à la page courante : on le colore en or
                className={({ isActive }) =>
                  cn(
                    'text-sm transition-colors hover:text-primary',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Rien pendant la vérification du token, puis prénom + Déconnexion, ou Connexion + Inscription */}
          <div className="flex items-center gap-2">
            {isLoading ? null : user ? (
              <>
                <span className="text-sm text-muted-foreground">
                  Bonjour, <span className="text-foreground">{user.firstName}</span>
                </span>
                <Button variant="ghost" onClick={handleLogout}>
                  Déconnexion
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/login">Connexion</Link>
                </Button>
                <Button asChild>
                  <Link to="/register">Inscription</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Outlet = emplacement où React Router affiche la page correspondant à l'URL */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}
