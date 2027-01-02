import { useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import InstallerCard from '../../components/InstallerCard'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listInstallers } from '../../api/installers'
import { SERVICE_CATEGORIES } from '../../utils/labels'

const field = 'w-full rounded-lg border border-stone-300 bg-surface px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

// The form keeps its own typing. It is rebuilt (key) whenever the address changes, so the
// Back button and shared links always fill the boxes correctly.
function FilterForm({ initial, onApply, onClear, hasFilters }) {
  const [values, setValues] = useState(initial)
  const update = (event) => setValues({ ...values, [event.target.name]: event.target.value })

  return (
    <form onSubmit={(e) => { e.preventDefault(); onApply(values) }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="text-xs font-semibold text-stone-700 lg:col-span-2">Company name
        <input name="q" value={values.q} onChange={update} placeholder="Search by name" className={`${field} mt-1 font-normal`} />
      </label>
      <label className="text-xs font-semibold text-stone-700">State
        <input name="state" value={values.state} onChange={update} placeholder="e.g. Oyo" className={`${field} mt-1 font-normal`} />
      </label>
      <label className="text-xs font-semibold text-stone-700">City
        <input name="city" value={values.city} onChange={update} placeholder="e.g. Ibadan" className={`${field} mt-1 font-normal`} />
      </label>
      <label className="text-xs font-semibold text-stone-700">Service
        <select name="service" value={values.service} onChange={update} className={`${field} mt-1 font-normal`}>
          <option value="">Any service</option>
          {SERVICE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
        <button className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">Search</button>
        {hasFilters && <button type="button" onClick={onClear} className="rounded-lg border border-stone-300 bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-stone-50">Clear filters</button>}
      </div>
    </form>
  )
}

export default function Installers() {
  usePageTitle('Find installers')
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const filters = { q: params.get('q') || '', state: params.get('state') || '', city: params.get('city') || '', service: params.get('service') || '' }
  const hasFilters = Object.values(filters).some(Boolean)
  const { data, loading, error, reload } = useApi(() => listInstallers({ ...filters, page }), [params.toString()])

  function apply(values) {
    const next = new URLSearchParams()
    Object.entries(values).forEach(([key, value]) => value.trim() && next.set(key, value.trim()))
    setParams(next)
  }

  function changePage(number) {
    const next = new URLSearchParams(params)
    next.set('page', String(number))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold text-ink">Find installers</h1>
      <p className="mt-1 text-sm text-stone-500">Every installer here has been approved by a Solar Match admin.</p>

      <div className="mt-6 rounded-xl border border-stone-200 bg-cream p-4">
        <FilterForm key={params.toString()} initial={filters} onApply={apply} onClear={() => setParams({})} hasFilters={hasFilters} />
      </div>

      <div className="mt-8">
        {loading && <Spinner label="Loading installers..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (
          <>
            <p className="mb-4 text-sm text-stone-500">{data.count} installer{data.count === 1 ? '' : 's'} found</p>
            {data.results.length === 0 ? (
              <EmptyState title="No installers match your search" text="Try a different name, a nearby city, or remove a filter." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.results.map((installer) => <InstallerCard key={installer.id} installer={installer} />)}
              </div>
            )}
            <Pagination data={data} page={page} onPageChange={changePage} />
          </>
        )}
      </div>
    </div>
  )
}
