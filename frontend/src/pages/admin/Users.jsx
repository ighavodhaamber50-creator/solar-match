import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import Alert from '../../components/ui/Alert'
import { useAuth } from '../../context/auth-context'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listUsers, setUserActive, verifyUserEmail } from '../../api/admin'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'

const field = 'mt-1 w-full rounded-lg border border-stone-300 bg-surface px-3.5 py-2.5 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'
const ROLE_TONES = { customer: 'blue', installer: 'amber', admin: 'red' }

// Rebuilt (key) whenever the address changes, so Back and shared links fill the boxes correctly.
function FilterForm({ initial, onApply, onClear, hasFilters }) {
  const [values, setValues] = useState(initial)
  const update = (e) => setValues({ ...values, [e.target.name]: e.target.value })
  return (
    <form onSubmit={(e) => { e.preventDefault(); onApply(values) }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-semibold text-stone-700 lg:col-span-2">Search by email or name
        <input name="q" value={values.q} onChange={update} placeholder="e.g. demo.customer" className={field} />
      </label>
      <label className="text-xs font-semibold text-stone-700">Role
        <select name="role" value={values.role} onChange={update} className={field}>
          <option value="">All roles</option><option value="customer">Customers</option><option value="installer">Installers</option><option value="admin">Admins</option>
        </select>
      </label>
      <label className="text-xs font-semibold text-stone-700">Account
        <select name="is_active" value={values.is_active} onChange={update} className={field}>
          <option value="">Any</option><option value="true">Active</option><option value="false">Deactivated</option>
        </select>
      </label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
        <button className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">Search</button>
        {hasFilters && <button type="button" onClick={onClear} className="rounded-lg border border-stone-300 bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-stone-50">Clear filters</button>}
      </div>
    </form>
  )
}

export default function Users() {
  usePageTitle('Users')
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const filters = { q: params.get('q') || '', role: params.get('role') || '', is_active: params.get('is_active') || '' }
  const hasFilters = Object.values(filters).some(Boolean)
  const { data, loading, error, reload } = useApi(() => listUsers({ ...filters, page }), [params.toString()])
  const [confirming, setConfirming] = useState(null) // the user whose active state will change
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeError, setNoticeError] = useState('')

  function apply(values) {
    const next = new URLSearchParams()
    Object.entries(values).forEach(([k, v]) => v.trim() && next.set(k, v.trim()))
    setParams(next)
  }

  async function toggleActive() {
    setBusy(true)
    setDialogError('')
    try {
      await setUserActive(confirming.id, !confirming.is_active)
      setNotice(`${confirming.email} was ${confirming.is_active ? 'deactivated' : 'reactivated'}.`)
      setNoticeError('')
      setConfirming(null)
      reload()
    } catch (err) {
      setDialogError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function verify(u) {
    setNotice('')
    setNoticeError('')
    try {
      await verifyUserEmail(u.id)
      setNotice(`${u.email} is now verified and can log in.`)
      reload()
    } catch (err) {
      setNoticeError(getErrorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold text-ink">Users</h1>
      <p className="mt-1 text-sm text-stone-500">Search accounts, deactivate or reactivate them, and verify emails that never arrived.</p>

      <div className="mt-5 rounded-xl border border-stone-200 bg-cream p-4">
        <FilterForm key={params.toString()} initial={filters} onApply={apply} onClear={() => setParams({})} hasFilters={hasFilters} />
      </div>

      <div className="mt-4 space-y-3">
        {notice && <Alert variant="success">{notice}</Alert>}
        {noticeError && <Alert>{noticeError}</Alert>}
      </div>

      <div className="mt-5">
        {loading && <Spinner label="Loading users..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title="No users match" text="Try a different search or clear the filters." />
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-500">{data.count} user{data.count === 1 ? '' : 's'}</p>
            <ul className="space-y-3">
              {data.results.map((u) => {
                const name = `${u.first_name || ''} ${u.last_name || ''}`.trim()
                const canToggle = u.role !== 'admin' && u.id !== me.id // the API refuses these, so we hide the button
                return (
                  <li key={u.id} className="rounded-xl border border-stone-200 bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{u.email}{u.id === me.id && <span className="ml-2 text-xs font-normal text-stone-400">(you)</span>}</p>
                        <p className="text-xs text-stone-500">{name || 'No name'}{u.phone_number ? ` · ${u.phone_number}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge tone={ROLE_TONES[u.role] || 'grey'}>{u.role}</Badge>
                        <Badge tone={u.email_verified ? 'green' : 'amber'}>{u.email_verified ? 'Email verified' : 'Email not verified'}</Badge>
                        {!u.is_active && <Badge tone="grey">Deactivated</Badge>}
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-stone-400">Joined {formatDate(u.date_joined)} · Last login {u.last_login ? formatDate(u.last_login) : 'never'}</p>
                    <div className="mt-3 flex gap-4 text-sm font-semibold">
                      {!u.email_verified && <button onClick={() => verify(u)} className="text-link hover:underline">Verify email</button>}
                      {canToggle && (
                        <button onClick={() => { setDialogError(''); setConfirming(u) }} className={u.is_active ? 'text-stone-500 hover:text-link' : 'text-link hover:underline'}>
                          {u.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            <Pagination data={data} page={page} onPageChange={(n) => { const next = new URLSearchParams(params); next.set('page', String(n)); setParams(next); window.scrollTo({ top: 0 }) }} />
          </>
        ))}
      </div>

      {confirming && (
        <ConfirmDialog
          title={`${confirming.is_active ? 'Deactivate' : 'Reactivate'} ${confirming.email}?`}
          confirmLabel={confirming.is_active ? 'Deactivate' : 'Reactivate'}
          busy={busy}
          error={dialogError}
          onConfirm={toggleActive}
          onCancel={() => setConfirming(null)}
        >
          {confirming.is_active ? <p>They can't log in, and their current sessions stop working straight away. You can reactivate them later.</p> : <p>They will be able to log in again.</p>}
        </ConfirmDialog>
      )}
    </div>
  )
}
