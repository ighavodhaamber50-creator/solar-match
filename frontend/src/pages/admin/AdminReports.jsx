import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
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
import { listReportsAdmin, resolveReport } from '../../api/adminContent'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'

const TABS = [['open', 'Open'], ['actioned', 'Actioned'], ['dismissed', 'Dismissed']]
const REASONS = { spam: 'Spam', fraud: 'Fraud or scam', abuse: 'Abuse or harassment', poor_work: 'Poor quality work', other: 'Something else' }
const TONES = { open: 'amber', actioned: 'green', dismissed: 'grey' }

export default function AdminReports() {
  usePageTitle('Reports')
  const [params, setParams] = useSearchParams()
  const status = TABS.some(([v]) => v === params.get('status')) ? params.get('status') : 'open'
  const page = Number(params.get('page')) || 1
  const { data, loading, error, reload } = useApi(() => listReportsAdmin({ status, page }), [status, page])
  const [action, setAction] = useState(null) // { type: 'actioned' | 'dismissed', report }
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  function change(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)))
    setParams(next)
  }

  function open(type, report) {
    setAction({ type, report })
    setNote('')
    setActionError('')
  }

  async function confirm() {
    if (!note.trim()) {
      setActionError('A note is required. It records what you decided and why.')
      return
    }
    setBusy(true)
    setActionError('')
    try {
      await resolveReport(action.report.id, { status: action.type, note: note.trim() })
      setNotice(action.type === 'actioned' ? 'Report marked as actioned.' : 'Report dismissed.')
      setAction(null)
      reload()
    } catch (err) {
      setActionError(getErrorMessage(err)) // for example: the report was already resolved
    } finally {
      setBusy(false)
    }
  }

  const tab = (active) => `border-b-2 px-1 pb-2 text-sm font-semibold ${active ? 'border-brand text-brand' : 'border-transparent text-stone-500 hover:text-ink'}`

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-ink">Reports</h1>
      <p className="mt-1 text-sm text-stone-500">Reports that users made about other accounts. Each one can be resolved once.</p>

      <div className="mt-5 flex gap-6 border-b border-stone-200">
        {TABS.map(([value, label]) => (
          <button key={value} className={tab(status === value)} onClick={() => { setNotice(''); change({ status: value === 'open' ? '' : value, page: '' }) }}>{label}</button>
        ))}
      </div>

      {notice && <div className="mt-4"><Alert variant="success">{notice}</Alert></div>}

      <div className="mt-5">
        {loading && <Spinner label="Loading reports..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title={`No ${status} reports`} text={status === 'open' ? 'Nothing is waiting for you.' : 'Nothing here yet.'} />
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-500">{data.count} report{data.count === 1 ? '' : 's'}</p>
            <ul className="space-y-3">
              {data.results.map((r) => (
                <li key={r.id} className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-ink">{REASONS[r.reason] || r.reason}</p>
                      <p className="mt-1 text-sm text-stone-600">About <span className="font-medium text-ink">{r.reported_user_email}</span></p>
                      <p className="text-xs text-stone-500">Reported by {r.reporter_email} · {formatDate(r.created_at)}</p>
                    </div>
                    <Badge tone={TONES[r.status] || 'grey'}>{r.status}</Badge>
                  </div>
                  {r.details && <p className="mt-3 whitespace-pre-line text-sm text-stone-800">{r.details}</p>}
                  <p className="mt-3 text-sm">
                    <Link to={`/admin/users?q=${encodeURIComponent(r.reported_user_email)}`} className="font-semibold text-brand hover:underline">Find this user</Link>
                    <span className="text-stone-400"> to deactivate the account if needed</span>
                  </p>
                  {r.status === 'open' ? (
                    <div className="mt-4 flex gap-3 sm:w-96">
                      <Button onClick={() => open('actioned', r)}>Mark as actioned</Button>
                      <Button variant="outline" onClick={() => open('dismissed', r)}>Dismiss</Button>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-[#F6F4F1] p-3 text-sm text-stone-700">
                      <span className="font-semibold">Your note{r.resolved_at ? ` (${formatDate(r.resolved_at)})` : ''}: </span>{r.resolution_note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <Pagination data={data} page={page} onPageChange={(n) => change({ page: n === 1 ? '' : n })} />
          </>
        ))}
      </div>

      {action && (
        <ConfirmDialog
          title={action.type === 'actioned' ? 'Mark this report as actioned?' : 'Dismiss this report?'}
          confirmLabel={action.type === 'actioned' ? 'Mark as actioned' : 'Dismiss report'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onCancel={() => setAction(null)}
        >
          <p>{action.type === 'actioned' ? 'Use this when you took action, such as deactivating the account.' : 'Use this when the report does not need any action.'} A report can be resolved only once.</p>
          <Textarea label="Note (required)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you decide, and why?" />
        </ConfirmDialog>
      )}
    </div>
  )
}
