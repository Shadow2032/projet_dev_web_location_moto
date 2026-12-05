import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Depuis n'importe quel composant : const { user, isAdmin, login, logout, updateUser } = useAuth()
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé à l’intérieur de <AuthProvider>')
  return context
}
