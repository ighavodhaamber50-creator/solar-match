import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthContext } from './auth-context'
import * as authApi from '../api/auth'
import { setAuthFailureHandler } from '../api/client'
import { clearTokens, getRefreshToken } from '../api/tokens'

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  // If a refresh token is saved, we must check it before deciding who is logged in.
  const [loading, setLoading] = useState(() => Boolean(getRefreshToken()))
  const restoring = useRef(false)

  // On page load the access token is gone (it only lives in memory), so /auth/me/ gets a
  // 401, the API client refreshes once, and the request is repeated. That is how a reload
  // keeps you logged in.
  useEffect(() => {
    if (!getRefreshToken()) return undefined
    let cancelled = false
    restoring.current = true
    authApi
      .getMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => clearTokens())
      .finally(() => {
        restoring.current = false
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // If a session dies later (refresh failed), send the person to the login page.
  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null)
      if (!restoring.current) navigate('/login', { replace: true, state: { expired: true } })
    })
  }, [navigate])

  const login = useCallback(async (email, password) => {
    const me = await authApi.login(email, password)
    setUser(me)
    return me
  }, [])

  const loginWithGoogle = useCallback(async (credential, role) => {
    const result = await authApi.loginWithGoogle(credential, role)
    setUser(result.user)
    return result
  }, [])

  const logout = useCallback(async () => {
    await authApi.logout()
    setUser(null)
    navigate('/login', { replace: true })
  }, [navigate])

  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe()
    setUser(me)
    return me
  }, [])

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user),
      loading,
      login,
      loginWithGoogle,
      logout,
      refreshUser,
    }),
    [user, loading, login, loginWithGoogle, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
