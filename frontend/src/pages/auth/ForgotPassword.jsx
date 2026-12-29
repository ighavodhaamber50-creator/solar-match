import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { requestPasswordReset } from '../../api/auth'
import { getErrorMessage } from '../../api/errors'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await requestPasswordReset(email)
      setSent(true) // the API gives the same answer whether or not the account exists
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FBEAE7] text-brand">
        <KeyRound size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-semibold text-ink">Reset your password</h1>
      {sent ? (
        <div className="mt-4 space-y-4 text-left">
          <Alert variant="success">If an account exists for {email}, we have sent a reset link. It works for 1 hour.</Alert>
          <p className="text-center text-xs text-stone-400">During the demo, emails may not arrive.</p>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-stone-500">Enter your email and we will send you a link to set a new password.</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
            <Input label="Email address" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            {error && <Alert>{error}</Alert>}
            <Button loading={busy}>Send reset link</Button>
          </form>
          <p className="mt-4 text-xs text-stone-400">Signed up with Google? Use this to set a password too.</p>
        </>
      )}
      <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-brand hover:underline">Back to sign in</Link>
    </div>
  )
}
