import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Use this in any component: const { user, role, login, logout } = useAuth()
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
