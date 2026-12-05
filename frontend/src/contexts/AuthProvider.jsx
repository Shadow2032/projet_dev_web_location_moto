import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from '@/contexts/AuthContext'
import { apiFetch, UNAUTHORIZED_EVENT } from '@/lib/api'

const TOKEN_KEY = 'token'

// Le contenu d'un JWT est lisible sans le secret : on y lit l'id de l'utilisateur (sub), comme dans le cours
function readUserId(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).sub ?? null
  } catch {
    return null
  }
}

function fetchUser(token) {
  const userId = readUserId(token)
  if (!userId) return Promise.reject(new Error('Token illisible'))
  return apiFetch(`/users/${userId}`)
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Vrai tant qu'on ne sait pas encore si le token enregistré est valide (évite d'afficher "Connexion" une fraction de seconde)
  const [isLoading, setIsLoading] = useState(() => localStorage.getItem(TOKEN_KEY) !== null)

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  // Au chargement du site : si un token est enregistré, on récupère l'utilisateur correspondant
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) return
    let cancelled = false

    fetchUser(token)
      .then((data) => {
        if (!cancelled) setUser(data)
      })
      .catch((error) => {
        // Token expiré, invalide ou compte supprimé : on l'oublie. Si l'API est injoignable, on le garde pour la prochaine fois
        if (!cancelled && error.status !== undefined) logout()
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [logout])

  // Une requête refusée en 401 alors qu'on envoyait un token (expiré pendant la navigation) : déconnexion
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout)
  }, [logout])

  // Renvoie l'utilisateur connecté, pour que la page puisse rediriger selon son rôle ; lève une ApiError si les identifiants sont faux
  const login = useCallback(async (email, password) => {
    const { token } = await apiFetch('/security/login', { method: 'POST', body: { email, password } })
    localStorage.setItem(TOKEN_KEY, token)
    try {
      const loggedUser = await fetchUser(token)
      setUser(loggedUser)
      return loggedUser
    } catch (error) {
      localStorage.removeItem(TOKEN_KEY)
      throw error
    }
  }, [])

  // Après une modification du profil : la page passe l'utilisateur renvoyé par l'API (prénom à jour dans tout le site)
  const value = useMemo(
    () => ({ user, isLoading, isAdmin: user?.role === 'ADMIN', login, logout, updateUser: setUser }),
    [user, isLoading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
