import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import Textarea from '../../components/ui/Textarea'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listApplications, verifyInstaller } from '../../api/admin'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'
import { serviceTags } from '../../utils/labels'

const TABS = [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']]
const TONES = { pending: 'amber', approved: 'green', rejected: 'red' }

export default function Applications() {
  usePageTitle('Installer applications')
  const [params, setParams] = useSearchParams()
  const status = TABS.some(([v]) => v === params.get('status')) ? params.get('status') : 'pending'
  const page = Number(params.get('page')) || 1
  const { data, loading, error, reload } = useApi(() => listApplications({ status, page }), [status, page])
  const [action, setAction] = useState(null) // { type: 'approve' | 'reject', app }
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  function change(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)))
    setParams(next)
  }

  function open(type, app) {
    setAction({ type, app })
    setReason('')
    setActionError('')
  }

  async function confirm() {
    const rejecting = action.type === 'reject'
    if (rejecting && !reason.trim()) {
      setActionError('A reason is required. The installer will see it.')
      return
    }
    setBusy(true)
    setActionError('')
    try {
      await verifyInstaller(action.app.id, rejecting ? { status: 'rejected', reason: reason.trim() } : { status: 'approved' })
      setAction(null)
      reload()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const tab = (active) => `border-b-2 px-1 pb-2 text-sm font-semibold ${active ? 'border-brand text-brand' : 'border-transparent text-stone-500 hover:text-ink'}`

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold text-ink">Installer applications</h1>
      <p className="mt-1 text-sm text-stone-500">Review each business before it goes live in the directory.</p>

      <div className="mt-5 flex gap-6 border-b border-stone-200">
        {TABS.map(([value, label]) => (
          <button key={value} className={tab(status === value)} onClick={() => change({ status: value === 'pending' ? '' : value, page: '' })}>{label}</button>
        ))}
      </div>

      <div className="mt-5">
        {loading && <Spinner label="Loading applications..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title={`No ${status} applications`} text={status === 'pending' ? 'New installer profiles appear here for review.' : 'Nothing here yet.'} />
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-500">{data.count} application{data.count === 1 ? '' : 's'}</p>
            <ul className="space-y-3">
              {data.results.map((a) => {
                const tags = serviceTags(a.services)
                return (
                  <li key={a.id} className="rounded-xl border border-stone-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-ink">{a.company_name}</p>
                        <p className="text-sm text-stone-500">{[a.city, a.state].filter(Boolean).join(', ')}{a.years_in_business != null ? ` · ${a.years_in_business} yrs in business` : ''}</p>
                      </div>
                      <Badge tone={TONES[a.verification_status]}>{a.verification_status}</Badge>
                    </div>
                    {a.description && <p className="mt-3 line-clamp-3 text-sm text-stone-700">{a.description}</p>}
                    <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                      <div><dt className="inline text-stone-500">Contact: </dt><dd className="inline font-medium text-ink">{a.user_email}</dd></div>
                      {a.website && <div><dt className="inline text-stone-500">Website: </dt><dd className="inline font-medium text-ink">{a.website}</dd></div>}
                      <div><dt className="inline text-stone-500">Submitted: </dt><dd className="inline font-medium text-ink">{formatDate(a.created_at)}</dd></div>
                    </dl>
                    {tags.length > 0 && (
                      <p className="mt-2 flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="rounded-full border border-stone-200 bg-[#F6F4F1] px-2.5 py-0.5 text-xs text-stone-700">{t}</span>)}</p>
                    )}
                    {a.verification_status === 'rejected' && a.rejection_reason && (
                      <p className="mt-3 text-sm text-red-800"><span className="font-semibold">Reason given: </span>{a.rejection_reason}</p>
                    )}
                    {a.verification_status === 'pending' && (
                      <div className="mt-4 flex gap-3 sm:w-80">
                        <Button onClick={() => open('approve', a)}>Approve</Button>
                        <Button variant="outline" onClick={() => open('reject', a)}>Reject</Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <Pagination data={data} page={page} onPageChange={(n) => change({ page: n === 1 ? '' : n })} />
          </>
        ))}
      </div>

      {action && (
        <ConfirmDialog
          title={action.type === 'approve' ? `Approve ${action.app.company_name}?` : `Reject ${action.app.company_name}?`}
          confirmLabel={action.type === 'approve' ? 'Yes, approve' : 'Reject application'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onCancel={() => setAction(null)}
        >
          {action.type === 'approve' ? (
            <p>The installer will appear in the public directory and can receive requests and send quotations.</p>
          ) : (
            <>
              <p>The installer sees your reason, and can edit their profile and send it back for review.</p>
              <Textarea label="Reason (required)" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tell the installer what to fix" />
            </>
          )}
        </ConfirmDialog>
      )}
    </div>
  )
}
