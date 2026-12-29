import { useState } from 'react'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useAuth } from '../../context/auth-context'
import { usePageTitle } from '../../hooks/usePageTitle'
import { updateProfile } from '../../api/account'
import { getErrorMessage, getFieldErrors } from '../../api/errors'

export default function Profile() {
  usePageTitle('My profile')
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({ first_name: user.first_name || '', last_name: user.last_name || '', phone_number: user.phone_number || '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const update = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setSaved(false) }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    setBusy(true)
    try {
      await updateProfile({ first_name: form.first_name.trim(), last_name: form.last_name.trim(), phone_number: form.phone_number.trim() })
      await refreshUser() // so your name in the sidebar updates too
      setSaved(true)
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold text-ink">My profile</h1>
      <p className="mt-1 text-sm text-stone-500">Installers only see your phone number and email after you accept their quotation.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <div className="grid grid-cols-2 gap-3">
          <Input label="First name" name="first_name" value={form.first_name} onChange={update} error={errors.first_name} autoComplete="given-name" />
          <Input label="Last name" name="last_name" value={form.last_name} onChange={update} error={errors.last_name} autoComplete="family-name" />
        </div>
        <Input label="Phone number" name="phone_number" type="tel" value={form.phone_number} onChange={update} error={errors.phone_number} placeholder="0803 000 0000" autoComplete="tel" />
        <div>
          <p className="mb-1 text-xs font-semibold text-stone-700">Email address</p>
          <p className="flex items-center gap-2 rounded-lg bg-[#F6F4F1] px-3.5 py-2.5 text-sm text-stone-700">
            {user.email} {user.email_verified && <Badge tone="green">Verified</Badge>}
          </p>
          <p className="mt-1 text-xs text-stone-500">Your email and account type can't be changed here.</p>
        </div>
        {saved && <Alert variant="success">Profile saved.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Button loading={busy}>Save changes</Button>
      </form>
      <p className="mt-4 text-xs text-stone-500">To change your password, log out and use "Forgot password" on the sign-in page.</p>
    </div>
  )
}
