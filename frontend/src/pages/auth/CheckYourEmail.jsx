import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Mail } from 'lucide-react'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { resendVerification } from '../../api/auth'
import { getErrorMessage } from '../../api/errors'

export default function CheckYourEmail() {
  const location = useLocation()
  const knownEmail = location.state?.email || ''
  const [email, setEmail] = useState(knownEmail)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  // The API allows only 5 resend requests per hour, so we pause the button for a minute.
  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function handleResend(event) {
    event.preventDefault()
    setMessage('')
    setError('')
    setBusy(true)
    try {
      await resendVerification(email)
      setMessage('If this account still needs verifying, we have sent a new link.')
      setCooldown(60)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FBEAE7] text-brand">
        <Mail size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-semibold text-ink">Check your email</h1>
      <p className="mt-2 text-sm text-stone-500">
        {knownEmail ? (
          <>We sent a verification link to <span className="font-medium text-ink">{knownEmail}</span>.</>
        ) : (
          'We send a verification link when you sign up.'
        )}{' '}
        Verify your email before you sign in. The link lasts 3 days.
      </p>

      <form onSubmit={handleResend} className="mt-6 space-y-4 text-left">
        {!knownEmail && <Input label="Email address" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />}
        {message && <Alert variant="success">{message}</Alert>}
        {error && <Alert>{error}</Alert>}
        <Button loading={busy} disabled={cooldown > 0}>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}</Button>
      </form>

      <p className="mt-5 text-xs text-stone-400">During the demo, emails may not arrive. An admin can verify your account instead.</p>
      <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-brand hover:underline">Back to sign in</Link>
    </div>
  )
}
