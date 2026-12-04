// Client de l'API : toutes les requêtes du front vers le backend passent par apiFetch.
// - l'adresse de l'API vient de VITE_API_URL (fichier frontend/.env) ;
// - le token JWT (stocké dans localStorage, comme dans le cours) est ajouté automatiquement ;
// - la réponse JSON est renvoyée directement ;
// - une réponse en erreur (4xx, 5xx) déclenche une ApiError avec le code HTTP.
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

// Émis quand l'API refuse un token envoyé (expiré, invalide) : AuthProvider l'écoute et déconnecte l'utilisateur
export const UNAUTHORIZED_EVENT = 'auth:unauthorized'

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error ?? `Erreur HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status // ex. 401 → se reconnecter, 404 → page introuvable, 422 → formulaire invalide
    this.data = data // corps de la réponse (détail des erreurs par champ, etc.)
  }
}

// Exemples :
//   const motos = await apiFetch('/motorcycles')
//   await apiFetch('/reservations', { method: 'POST', body: { motorcycleId, startDate, endDate } })
export async function apiFetch(path, { body, headers, ...options } = {}) {
  const token = localStorage.getItem('token')

  const response = await fetch(API_URL + path, {
    ...options,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  // 204 No Content (ex. après une suppression) : pas de corps à lire
  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    throw new ApiError(response.status, data)
  }
  return data
}
