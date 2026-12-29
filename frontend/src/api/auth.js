import api from './client'
import { setTokens, clearTokens, getRefreshToken } from './tokens'

export async function getMe() {
  const { data } = await api.get('/auth/me/')
  return data
}

// Log in, save both tokens, then ask /auth/me/ who this is (role + email_verified).
export async function login(email, password) {
  const { data } = await api.post('/auth/login/', { email, password })
  setTokens(data)
  try {
    return await getMe()
  } catch (error) {
    clearTokens()
    throw error
  }
}

// credential = the Google ID token. role is only used the first time an account is created.
export async function loginWithGoogle(credential, role) {
  const body = role ? { credential, role } : { credential }
  const { data } = await api.post('/auth/google/', body)
  setTokens(data)
  try {
    return { user: await getMe(), created: data.created }
  } catch (error) {
    clearTokens()
    throw error
  }
}

export async function register(fields) {
  const { data } = await api.post('/auth/register/', fields)
  return data
}

export async function logout() {
  const refresh = getRefreshToken()
  try {
    if (refresh) await api.post('/auth/logout/', { refresh })
  } catch {
    // even if the server call fails, the user must still be logged out on this device
  } finally {
    clearTokens()
  }
}

export const verifyEmail = (token) => api.post('/auth/verify-email/', { token }).then((r) => r.data)
export const resendVerification = (email) => api.post('/auth/resend-verification/', { email }).then((r) => r.data)
export const requestPasswordReset = (email) => api.post('/auth/password-reset/', { email }).then((r) => r.data)
export const confirmPasswordReset = ({ uid, token, password }) =>
  api.post('/auth/password-reset/confirm/', { uid, token, password }).then((r) => r.data)
