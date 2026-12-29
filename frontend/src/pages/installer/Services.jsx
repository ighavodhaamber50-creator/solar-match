import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Spinner from '../../components/ui/Spinner'
import Textarea from '../../components/ui/Textarea'
import { useInstaller } from '../../context/installer-context'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { createService, deleteService, listMyServices, updateService } from '../../api/installer'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { SERVICE_CATEGORIES, categoryLabel } from '../../utils/labels'
import { formatNaira } from '../../utils/format'

const MAX_SERVICES = 20

function ServiceForm({ initial, submitLabel, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    category: initial?.category || 'installation',
    description: initial?.description || '',
    starting_price: initial?.starting_price ?? '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    const payload = { name: form.name.trim(), category: form.category, description: form.description.trim() }
    if (form.starting_price !== '') payload.starting_price = Number(form.starting_price)
    else if (initial) payload.starting_price = null // clearing the price while editing
    setBusy(true)
    try {
      await onSave(payload)
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-stone-300 bg-[#FBF8F4] p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Service name" name="name" required maxLength={100} value={form.name} onChange={update} placeholder="Rooftop solar installation" error={errors.name} />
        <Select label="Category" name="category" value={form.category} onChange={update} options={SERVICE_CATEGORIES} error={errors.category} />
      </div>
      <Textarea label="Description (optional)" name="description" rows={3} value={form.description} onChange={update} error={errors.description} />
      <Input label="Starting price in naira (optional)" name="starting_price" type="number" min="0" inputMode="numeric" value={form.starting_price} onChange={update} placeholder="1800000" hint="Leave blank to show 'Ask for a price'." error={errors.starting_price} />
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3 sm:w-80">
        <Button variant="outline" type="button" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  )
}

export default function Services() {
  usePageTitle('Services')
  const { profile, loading: profileLoading, error: profileError, reload: reloadProfile } = useInstaller()
  const services = useApi(() => (profile ? listMyServices() : Promise.resolve([])), [Boolean(profile)])
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  if (profileLoading) return <Spinner label="Loading..." />
  if (profileError) return <ErrorState message={profileError} onRetry={reloadProfile} />
  if (!profile) {
    return (
      <EmptyState title="Create your business profile first" text="You can add services once your profile exists.">
        <Link to="/installer/profile" className="inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">Create profile</Link>
      </EmptyState>
    )
  }

  const list = services.data || []

  async function handleDelete() {
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteService(deleting.id)
      setDeleting(null)
      services.reload()
    } catch (err) {
      setDeleteError(getErrorMessage(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Services</h1>
          <p className="mt-1 text-sm text-stone-500">What you offer. These show on your public profile once you are approved. {list.length} of {MAX_SERVICES} used.</p>
        </div>
        {!adding && (
          <div className="w-40"><Button disabled={list.length >= MAX_SERVICES} onClick={() => { setAdding(true); setEditingId(null) }}>Add service</Button></div>
        )}
      </div>

      {adding && (
        <div className="mt-5">
          <ServiceForm submitLabel="Add service" onCancel={() => setAdding(false)} onSave={async (payload) => { await createService(payload); setAdding(false); services.reload() }} />
        </div>
      )}

      <div className="mt-5">
        {services.loading && !services.data && <Spinner label="Loading your services..." />}
        {services.error && <ErrorState message={services.error} onRetry={services.reload} />}
        {services.data && list.length === 0 && !adding && (
          <EmptyState title="No services yet" text="Add the work you do, such as installation, batteries or maintenance." />
        )}
        <ul className="space-y-3">
          {list.map((s) => (
            <li key={s.id}>
              {editingId === s.id ? (
                <ServiceForm initial={s} submitLabel="Save changes" onCancel={() => setEditingId(null)} onSave={async (payload) => { await updateService(s.id, payload); setEditingId(null); services.reload() }} />
              ) : (
                <div className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-ink">{s.name}</p>
                      <div className="mt-1"><Badge tone="grey">{categoryLabel(s.category)}</Badge></div>
                    </div>
                    <p className="text-sm font-semibold text-ink">{s.starting_price != null ? `From ${formatNaira(s.starting_price)}` : 'Ask for a price'}</p>
                  </div>
                  {s.description && <p className="mt-3 text-sm text-stone-600">{s.description}</p>}
                  <div className="mt-4 flex gap-4 text-sm font-semibold">
                    <button onClick={() => { setEditingId(s.id); setAdding(false) }} className="text-brand hover:underline">Edit</button>
                    <button onClick={() => { setDeleteError(''); setDeleting(s) }} className="text-stone-500 hover:text-brand">Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {deleting && (
        <ConfirmDialog title={`Delete "${deleting.name}"?`} confirmLabel="Delete" busy={deleteBusy} error={deleteError} onConfirm={handleDelete} onCancel={() => setDeleting(null)}>
          <p>It will disappear from your public profile. This can't be undone.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
