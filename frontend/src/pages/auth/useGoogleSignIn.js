import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/auth-context'
import { getErrorMessage } from '../../api/errors'
import { homeForRole } from '../../routes/roleHome'

// Shared by the Login and Register pages. getRole() returns "customer" or "installer" on
// Register, and nothing on Login (existing accounts keep their role; a brand-new account
// created from the Login page becomes a customer).
export function useGoogleSignIn(getRole) {
  const { loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onCredential(credential) {
    setError('')
    setBusy(true)
    try {
      const { user, created } = await loginWithGoogle(credential, getRole?.())
      // A new installer still needs a business profile, so send them straight to it.
      const target =
        created && user.role === 'installer' ? '/installer/profile' : location.state?.from?.pathname || homeForRole(user.role)
      navigate(target, { replace: true, state: { welcome: created ? user.role : null } })
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return { onCredential, onError: setError, error, busy }
}
