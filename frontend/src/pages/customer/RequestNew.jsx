import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { X } from 'lucide-react'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import StarRating from '../../components/ui/StarRating'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getInstaller, listInstallers } from '../../api/installers'
import { createRequest } from '../../api/customer'
import { getErrorMessage, getFieldErrors } from '../../api/errors'

const MAX_INSTALLERS = 5
const PROPERTY_TYPES = [{ value: 'residential', label: 'Residential' }, { value: 'commercial', label: 'Commercial' }]

export default function RequestNew() {
  usePageTitle('Request quotations')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preselect = params.get('installer')

  const [selected, setSelected] = useState({}) // { installerId: companyName }, kept while you change pages
  const [search, setSearch] = useState({ q: '', page: 1 })
  const [searchText, setSearchText] = useState('')
  const [form, setForm] = useState({
    property_type: params.get('property_type') || 'residential',
    state: params.get('state') || '',
    city: params.get('city') || '',
    description: '',
    budget_min: '',
    budget_max: '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const installers = useApi(() => listInstallers({ q: search.q, page: search.page }), [search.q, search.page])

  // Coming from an installer's profile ("Request a quote") ticks that installer for you.
  useEffect(() => {
    if (!preselect) return undefined
    let cancelled = false
    getInstaller(preselect)
      .then((i) => !cancelled && setSelected((s) => (Object.keys(s).length ? s : { [i.id]: i.company_name })))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [preselect])

  const count = Object.keys(selected).length
  const full = count >= MAX_INSTALLERS
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  function toggle(installer) {
    setSelected((current) => {
      const next = { ...current }
      if (next[installer.id]) delete next[installer.id]
      else if (Object.keys(next).length < MAX_INSTALLERS) next[installer.id] = installer.company_name
      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    if (count === 0) {
      setErrors({ installer_ids: 'Choose at least one installer.' })
      return
    }
    const body = { ...form, installer_ids: Object.keys(selected).map(Number) }
    ;['budget_min', 'budget_max'].forEach((key) => {
      if (body[key] === '') delete body[key]
      else body[key] = Number(body[key])
    })
    setBusy(true)
    try {
      const created = await createRequest(body)
      navigate(`/customer/requests/${created.id}`, { state: { sent: true } })
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold text-ink">Request quotations</h1>
      <p className="mt-1 text-sm text-stone-500">Pick up to 5 installers and tell them about your property.</p>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-stone-200 bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">1. Choose installers</h2>
            <span className="text-xs font-semibold text-link">{count} of {MAX_INSTALLERS} selected</span>
          </div>

          {count > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {Object.entries(selected).map(([id, name]) => (
                <li key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-tint py-1 pl-3 pr-1.5 text-xs font-medium text-link">
                  {name}
                  <button type="button" onClick={() => toggle({ id, company_name: name })} aria-label={`Remove ${name}`} className="rounded-full p-0.5 hover:bg-surface/60"><X size={14} /></button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex gap-2">
            <label htmlFor="picker-search" className="sr-only">Search installers</label>
            <input id="picker-search" value={searchText} onChange={(e) => setSearchText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), setSearch({ q: searchText.trim(), page: 1 }))}
              placeholder="Search by name" className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
            <button type="button" onClick={() => setSearch({ q: searchText.trim(), page: 1 })} className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-ink hover:bg-stone-50">Search</button>
          </div>

          <div className="mt-2">
            {installers.loading && <Spinner label="Loading installers..." />}
            {installers.error && <ErrorState message={installers.error} onRetry={installers.reload} />}
            {installers.data && installers.data.results.length === 0 && <p className="py-6 text-center text-sm text-stone-500">No installers found.</p>}
            {installers.data && installers.data.results.map((i) => {
              const checked = Boolean(selected[i.id])
              return (
                <label key={i.id} className="flex cursor-pointer items-center gap-3 border-b border-stone-200 py-3 last:border-0">
                  <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggle(i)} className="h-4 w-4 accent-brand" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{i.company_name}</span>
                    <span className="block text-xs text-stone-500">{[i.city, i.state].filter(Boolean).join(', ')}</span>
                  </span>
                  <StarRating rating={i.average_rating} />
                </label>
              )
            })}
          </div>
          <Pagination data={installers.data} page={search.page} onPageChange={(page) => setSearch({ ...search, page })} />
          {full && <p className="mt-3 text-xs text-stone-500">You have chosen the maximum of 5. Remove one to pick another.</p>}
          {errors.installer_ids && <p className="mt-3 text-xs text-red-600">{errors.installer_ids}</p>}
        </section>

        <section className="space-y-4 rounded-xl border border-stone-200 bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">2. Property details</h2>
          <Select label="Property type" name="property_type" value={form.property_type} onChange={update} options={PROPERTY_TYPES} error={errors.property_type} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="State" name="state" required value={form.state} onChange={update} placeholder="Oyo" error={errors.state} />
            <Input label="City" name="city" required value={form.city} onChange={update} placeholder="Ibadan" error={errors.city} />
          </div>
          <Textarea label="Description" name="description" required value={form.description} onChange={update} placeholder="Describe your property and what you want to power" error={errors.description} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Minimum budget (₦, optional)" name="budget_min" type="number" min="0" inputMode="numeric" value={form.budget_min} onChange={update} error={errors.budget_min} />
            <Input label="Maximum budget (₦, optional)" name="budget_max" type="number" min="0" inputMode="numeric" value={form.budget_max} onChange={update} error={errors.budget_max} />
          </div>
          {error && <Alert>{error}</Alert>}
          <Button loading={busy}>{busy ? 'Sending...' : `Send request to ${count || ''} ${count === 1 ? 'installer' : 'installers'}`.replace('  ', ' ')}</Button>
          <p className="text-xs text-stone-500">Your phone number and email stay private until you accept a quotation.</p>
        </section>
      </form>
    </div>
  )
}
