import { useState } from 'react'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import ErrorState from '../../components/ui/ErrorState'
import Input from '../../components/ui/Input'
import Spinner from '../../components/ui/Spinner'
import Textarea from '../../components/ui/Textarea'
import StatusBanner from '../../components/installer/StatusBanner'
import { useInstaller } from '../../context/installer-context'
import { usePageTitle } from '../../hooks/usePageTitle'
import { createMyProfile, updateMyProfile } from '../../api/installer'
import { getErrorMessage, getFieldErrors } from '../../api/errors'

function ProfileForm({ profile, onSaved }) {
  const [form, setForm] = useState({
    company_name: profile?.company_name || '',
    state: profile?.state || '',
    city: profile?.city || '',
    years_in_business: profile?.years_in_business ?? '',
    website: profile?.website || '',
    description: profile?.description || '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const update = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setSaved(false) }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    const body = { company_name: form.company_name.trim(), state: form.state.trim(), city: form.city.trim() }
    if (form.years_in_business !== '') body.years_in_business = Number(form.years_in_business)
    // Optional text fields: leave them out when blank, unless you are clearing something that was filled in.
    ;['website', 'description'].forEach((key) => {
      const value = form[key].trim()
      if (value || profile?.[key]) body[key] = value
    })
    setBusy(true)
    try {
      onSaved(profile ? await updateMyProfile(body) : await createMyProfile(body))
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
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-stone-200 bg-surface p-6">
      <Input label="Company name" name="company_name" required value={form.company_name} onChange={update} error={errors.company_name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="State" name="state" required value={form.state} onChange={update} placeholder="Oyo" error={errors.state} />
        <Input label="City" name="city" required value={form.city} onChange={update} placeholder="Ibadan" error={errors.city} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Years in business (optional)" name="years_in_business" type="number" min="0" max="100" value={form.years_in_business} onChange={update} error={errors.years_in_business} />
        <Input label="Website (optional)" name="website" type="url" value={form.website} onChange={update} placeholder="https://example.com" error={errors.website} />
      </div>
      <Textarea label="Description (optional)" name="description" rows={5} value={form.description} onChange={update} placeholder="What do you install, and who do you work for?" hint="This appears on your public profile once approved." error={errors.description} />
      {saved && <Alert variant="success">{profile ? 'Profile saved.' : 'Profile created. An admin will review it soon.'}</Alert>}
      {error && <Alert>{error}</Alert>}
      <div className="sm:w-56"><Button loading={busy}>{profile ? 'Save changes' : 'Create profile'}</Button></div>
    </form>
  )
}

export default function BusinessProfile() {
  usePageTitle('Business profile')
  const { profile, loading, error, reload, setProfile } = useInstaller()

  if (loading) return <Spinner label="Loading your profile..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold text-ink">Business profile</h1>
      <p className="mt-1 text-sm text-stone-500">
        {profile ? 'Tell customers who you are. An admin approves your profile before you go live.' : 'Create your profile so an admin can approve it and customers can find you.'}
      </p>
      {profile && <div className="mt-5"><StatusBanner profile={profile} /></div>}
      <div className="mt-5">
        <ProfileForm key={profile?.id || 'new'} profile={profile} onSaved={setProfile} />
      </div>
    </div>
  )
}
