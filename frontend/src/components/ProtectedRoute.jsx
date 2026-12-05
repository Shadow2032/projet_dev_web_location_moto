import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/contexts/AuthContext'

// Protège un groupe de routes dans App.jsx :
//   <Route element={<ProtectedRoute />}>                    → membres connectés
//   <Route element={<ProtectedRoute roles={['ADMIN']} />}> → admins uniquement
// Ce n'est que de l'affichage : la vraie protection est faite par l'API (checkAuth, checkRole)
export default function ProtectedRoute({ roles }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  // Token en cours de vérification : on attend, sinon on redirigerait à tort vers /login au rechargement
  if (isLoading) {
    return <p className="py-16 text-center text-muted-foreground">Chargement…</p>
  }

  // Pas connecté : page de connexion, qui ramènera ici après (state.from, lu par Login.jsx)
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  // Connecté mais rôle insuffisant (un USER sur une URL /admin) : retour à l'accueil
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
