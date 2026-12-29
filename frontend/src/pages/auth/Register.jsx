import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import OrDivider from '../../components/ui/OrDivider'
import GoogleButton from '../../components/ui/GoogleButton'
import { GOOGLE_ENABLED } from '../../utils/google'
import { register } from '../../api/auth'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { useGoogleSignIn } from './useGoogleSignIn'

const ROLES = [
  { value: 'customer', label: "I'm a customer" },
  { value: 'installer', label: "I'm an installer" },
]

export default function Register() {
  const navigate = useNavigate()
  const [role, setRole] = useState('customer')
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone_number: '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const google = useGoogleSignIn(() => role)

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    if (form.password.length < 8) {
      setErrors({ password: 'Use at least 8 characters.' })
      return
    }
    setBusy(true)
    try {
      const payload = { ...form, role }
      if (!payload.phone_number) delete payload.phone_number
      await register(payload)
      navigate('/check-your-email', { state: { email: form.email } })
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      if (Object.keys(fields).length === 0) setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold text-ink">Create your account</h1>
      <p className="mt-2 text-sm text-stone-500">It takes about a minute.</p>

      <div role="radiogroup" aria-label="Account type" className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#F6F4F1] p-1">
        {ROLES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => setRole(value)}
            className={`rounded-md py-2 text-sm ${role === value ? 'border border-stone-200 bg-white font-semibold text-ink' : 'font-medium text-stone-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {GOOGLE_ENABLED && (
        <div className="mt-5">
          {google.error && <div className="mb-3"><Alert>{google.error}</Alert></div>}
          {/* key={role} rebuilds the button when the choice changes, so it always sends the current role */}
          <GoogleButton key={role} onCredential={google.onCredential} onError={google.onError} text="signup_with" />
          <OrDivider text="or with email" />
        </div>
      )}

      <form onSubmit={handleSubmit} className={`space-y-4 ${GOOGLE_ENABLED ? '' : 'mt-5'}`}>
        <div className="grid grid-cols-2 gap-3">
          <Input label="First name" name="first_name" required autoComplete="given-name" value={form.first_name} onChange={update} error={errors.first_name} />
          <Input label="Last name" name="last_name" required autoComplete="family-name" value={form.last_name} onChange={update} error={errors.last_name} />
        </div>
        <Input label="Email address" name="email" type="email" required autoComplete="email" placeholder="you@example.com" value={form.email} onChange={update} error={errors.email} />
        <Input label="Phone number (optional)" name="phone_number" type="tel" autoComplete="tel" placeholder="0803 000 0000" value={form.phone_number} onChange={update} error={errors.phone_number} />
        <Input label="Password" name="password" type="password" required autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={update} error={errors.password} />
        <label className="flex items-start gap-2 text-sm text-stone-600">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 accent-[#C62828]" />
          I agree to the Terms and Privacy Policy
        </label>
        {error && <Alert>{error}</Alert>}
        <Button loading={busy}>{busy ? 'Creating your account...' : 'Create account'}</Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Already have an account? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link>
      </p>
    </div>
  )
}
