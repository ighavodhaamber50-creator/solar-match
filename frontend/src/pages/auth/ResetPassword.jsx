import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { confirmPasswordReset } from '../../api/auth'
import { getErrorMessage } from '../../api/errors'

// The email link opens /reset-password?uid=...&token=...
export default function ResetPassword() {
  const [params] = useSearchParams()
  const uid = params.get('uid')
  const token = params.get('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8) return setError('Use at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setBusy(true)
    try {
      await confirmPasswordReset({ uid, token, password })
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!uid || !token) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-ink">This link is not complete</h1>
        <p className="mt-2 text-sm text-stone-500">Open the reset link from your email again, or ask for a new one.</p>
        <Link to="/forgot-password" className="mt-5 inline-block text-sm font-semibold text-link hover:underline">Get a new link</Link>
      </div>
    )
  }

  if (done) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-ink">Password updated</h1>
        <p className="mt-2 text-sm text-stone-500">You have been signed out on all devices. Sign in with your new password.</p>
        <Link to="/login" state={{ reset: true }} className="mt-6 block rounded-lg bg-brand py-3 text-sm font-semibold text-on-brand hover:bg-brand-dark">Go to sign in</Link>
      </div>
    )
  }

  return (
    <div className="text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-tint text-link">
        <KeyRound size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-semibold text-ink">Set a new password</h1>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
        <Input label="New password" type="password" required autoComplete="new-password" hint="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Input label="Confirm new password" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <Alert>{error}</Alert>}
        <Button loading={busy}>Update password</Button>
      </form>
    </div>
  )
}
