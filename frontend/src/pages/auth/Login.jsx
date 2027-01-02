import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import OrDivider from '../../components/ui/OrDivider'
import GoogleButton from '../../components/ui/GoogleButton'
import { GOOGLE_ENABLED } from '../../utils/google'
import { useAuth } from '../../context/auth-context'
import { getErrorMessage, isEmailNotVerified } from '../../api/errors'
import { homeForRole } from '../../routes/roleHome'
import { useGoogleSignIn } from './useGoogleSignIn'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const google = useGoogleSignIn() // no role on the login page

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const me = await login(email, password)
      navigate(location.state?.from?.pathname || homeForRole(me.role), { replace: true })
    } catch (err) {
      if (isEmailNotVerified(err)) {
        navigate('/check-your-email', { state: { email } })
        return
      }
      setError(err.response?.status === 401 ? 'Incorrect email or password, or this account has been deactivated.' : getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold text-ink">Welcome back</h1>
      <p className="mt-2 text-sm text-stone-500">Sign in to manage your requests and quotes.</p>

      <div className="mt-6 space-y-3">
        {location.state?.expired && <Alert variant="info">Your session expired. Please sign in again.</Alert>}
        {location.state?.verified && <Alert variant="success">Email verified. You can sign in now.</Alert>}
        {location.state?.reset && <Alert variant="success">Password updated. Sign in with your new password.</Alert>}
      </div>

      {GOOGLE_ENABLED && (
        <div className="mt-6">
          {google.error && <div className="mb-3"><Alert>{google.error}</Alert></div>}
          <GoogleButton onCredential={google.onCredential} onError={google.onError} text="signin_with" />
          <OrDivider text="or with email" />
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <Input label="Email address" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div>
          <Input label="Password" type="password" required autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-xs font-semibold text-link hover:underline">Forgot password?</Link>
          </div>
        </div>
        {error && <Alert>{error}</Alert>}
        <Button loading={busy}>{busy ? 'Signing in... this can take a few seconds' : 'Sign in'}</Button>
      </form>


      <p className="mt-8 text-center text-sm text-stone-500">
        New to Solar Match? <Link to="/register" className="font-semibold text-link hover:underline">Create an account</Link>
      </p>
    </div>
  )
}
