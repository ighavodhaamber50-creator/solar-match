import axios from 'axios'
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './tokens'

// VITE_API_URL already ends in /api, so every path in the app starts after it,
// for example api.get('/installers/') and api.post('/auth/login/', {...}).
const baseURL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
if (!baseURL) {
  console.error('VITE_API_URL is missing. Check your .env file, then restart npm run dev.')
}

// The free server can need about a minute to wake up, so we wait up to 90 seconds
// instead of treating slowness as an error.
const TIMEOUT_MS = 90000

const api = axios.create({ baseURL, timeout: TIMEOUT_MS })

// A second client with NO interceptors, used only for refreshing, so a failed
// refresh can never trigger another refresh (an endless loop).
const bare = axios.create({ baseURL, timeout: TIMEOUT_MS })

// The auth context (Step 2) registers a function here that sends the user to the login page.
let onAuthFailure = () => {}
export function setAuthFailureHandler(fn) {
  onAuthFailure = fn
}

// 1) Attach the access token to every request.
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 2) Refresh once, even if several requests fail at the same moment.
//    Refresh tokens rotate: each refresh returns a NEW access AND a NEW refresh token,
//    and the old refresh token stops working immediately. setTokens saves both.
let refreshing = null
function refreshTokens() {
  if (!refreshing) {
    const refresh = getRefreshToken()
    if (!refresh) return Promise.reject(new Error('No refresh token'))
    refreshing = bare
      .post('/auth/refresh/', { refresh })
      .then((res) => {
        setTokens(res.data)
        return res.data.access
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

// A 401 from these is a real answer (wrong password, bad link), not an expired session.
const NO_REFRESH = /^\/auth\/(login|register|google|refresh|verify-email|resend-verification|password-reset)/

// 3) On a 401: refresh once and retry the same request. If that fails, log out.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const status = error.response?.status

    if (status === 401 && original && !NO_REFRESH.test(original.url || '')) {
      if (!original._retry && getRefreshToken()) {
        original._retry = true
        try {
          const access = await refreshTokens()
          original.headers.Authorization = `Bearer ${access}`
          return api(original)
        } catch {
          // refresh failed: fall through to logout below
        }
      }
      clearTokens()
      onAuthFailure()
    }
    return Promise.reject(error)
  },
)

export default api
