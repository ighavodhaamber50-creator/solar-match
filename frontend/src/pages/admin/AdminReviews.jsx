import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import StarRating from '../../components/ui/StarRating'
import Textarea from '../../components/ui/Textarea'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listReviewsAdmin, moderateReview } from '../../api/adminContent'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'

const TABS = [['visible', 'Visible'], ['hidden', 'Hidden']]

export default function AdminReviews() {
  usePageTitle('Review moderation')
  const [params, setParams] = useSearchParams()
  const status = params.get('status') === 'hidden' ? 'hidden' : 'visible'
  const page = Number(params.get('page')) || 1
  const { data, loading, error, reload } = useApi(() => listReviewsAdmin({ status, page }), [status, page])
  const [action, setAction] = useState(null) // { type: 'hide' | 'restore', review }
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  function change(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)))
    setParams(next)
  }

  function open(type, review) {
    setAction({ type, review })
    setNote('')
    setActionError('')
  }

  async function confirm() {
    const hiding = action.type === 'hide'
    if (hiding && !note.trim()) {
      setActionError('A note is required when hiding a review.')
      return
    }
    setBusy(true)
    setActionError('')
    try {
      await moderateReview(action.review.id, hiding ? { status: 'hidden', note: note.trim() } : { status: 'visible' })
      setNotice(hiding ? 'Review hidden. It no longer shows publicly or counts toward the average.' : 'Review restored. It shows publicly again.')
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
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-ink">Review moderation</h1>
      <p className="mt-1 text-sm text-stone-500">Hide abusive reviews. Hidden reviews disappear from public pages and from the averages.</p>

      <div className="mt-5 flex gap-6 border-b border-stone-200">
        {TABS.map(([value, label]) => (
          <button key={value} className={tab(status === value)} onClick={() => { setNotice(''); change({ status: value === 'visible' ? '' : value, page: '' }) }}>{label}</button>
        ))}
      </div>

      {notice && <div className="mt-4"><Alert variant="success">{notice}</Alert></div>}

      <div className="mt-5">
        {loading && <Spinner label="Loading reviews..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title={`No ${status} reviews`} text={status === 'visible' ? 'Customer reviews appear here once they are written.' : 'Reviews you hide appear here.'} />
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-500">{data.count} review{data.count === 1 ? '' : 's'}</p>
            <ul className="space-y-3">
              {data.results.map((r) => (
                <li key={r.id} className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StarRating rating={r.rating} size={16} />
                    <span className="text-xs text-stone-400">{formatDate(r.created_at)}</span>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">
                    For <Link to={`/installers/${r.installer_id}`} className="font-semibold text-ink hover:text-brand hover:underline">{r.company_name}</Link> by {r.customer_email}
                  </p>
                  {r.comment ? <p className="mt-3 whitespace-pre-line text-sm text-stone-800">{r.comment}</p> : <p className="mt-3 text-sm italic text-stone-400">No comment, rating only.</p>}
                  {status === 'hidden' && (
                    <p className="mt-3 text-sm text-stone-600"><Badge tone="grey">Hidden</Badge> <span className="ml-1">{r.moderation_note}</span></p>
                  )}
                  <div className="mt-4 text-sm font-semibold">
                    {status === 'visible'
                      ? <button onClick={() => open('hide', r)} className="text-stone-500 hover:text-brand">Hide review</button>
                      : <button onClick={() => open('restore', r)} className="text-brand hover:underline">Restore review</button>}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination data={data} page={page} onPageChange={(n) => change({ page: n === 1 ? '' : n })} />
          </>
        ))}
      </div>

      {action && (
        <ConfirmDialog
          title={action.type === 'hide' ? 'Hide this review?' : 'Restore this review?'}
          confirmLabel={action.type === 'hide' ? 'Hide review' : 'Restore review'}
          busy={busy}
          error={actionError}
          onConfirm={confirm}
          onCancel={() => setAction(null)}
        >
          {action.type === 'hide' ? (
            <>
              <p>It will disappear from {action.review.company_name}'s public profile and from their average rating.</p>
              <Textarea label="Reason for hiding (required)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: abusive language" />
            </>
          ) : (
            <p>It will appear on {action.review.company_name}'s public profile again and count toward the average.</p>
          )}
        </ConfirmDialog>
      )}
    </div>
  )
}
