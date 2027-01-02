import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { acceptQuotation, getRequest } from '../../api/customer'
import { getErrorMessage } from '../../api/errors'
import { formatDate, formatNaira } from '../../utils/format'

// A quotation can be accepted until the end of its valid_until day.
const isExpired = (q) => q.status === 'submitted' && new Date(`${q.valid_until}T23:59:59`) < new Date()

function statusBadge(q) {
  if (q.status === 'accepted') return <Badge tone="green">Accepted</Badge>
  if (q.status === 'rejected') return <Badge tone="grey">Not chosen</Badge>
  if (isExpired(q)) return <Badge tone="grey">Expired</Badge>
  return <Badge tone="amber">Awaiting your decision</Badge>
}

export default function RequestDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { data, loading, error, reload } = useApi(() => getRequest(id), [id])
  const [updated, setUpdated] = useState(null) // the request returned by the API after accepting
  const [confirming, setConfirming] = useState(null)
  const [busy, setBusy] = useState(false)
  const [acceptError, setAcceptError] = useState('')
  const request = updated || data
  usePageTitle(request ? 'Request details' : '')

  async function handleAccept() {
    setBusy(true)
    setAcceptError('')
    try {
      setUpdated(await acceptQuotation(confirming.id))
      setConfirming(null)
    } catch (err) {
      setAcceptError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading && !request) return <Spinner label="Loading your request..." />
  if (error) {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState message={error} onRetry={reload} />
        <Link to="/customer/requests" className="mt-4 inline-block text-sm font-semibold text-link hover:underline">Back to my requests</Link>
      </div>
    )
  }

  const quotations = request.quotations || [] // the API sends them cheapest first
  const open = request.status === 'open'
  const eligible = quotations.filter((q) => q.status === 'submitted' && !isExpired(q))
  const cheapest = open && eligible.length > 1 ? eligible[0].id : null
  const winner = quotations.find((q) => q.status === 'accepted')
  const budget = request.budget_min != null || request.budget_max != null
    ? `${request.budget_min != null ? formatNaira(request.budget_min) : '...'} to ${request.budget_max != null ? formatNaira(request.budget_max) : '...'}`
    : null

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/customer/requests" className="text-sm text-stone-500 hover:text-link">&larr; My requests</Link>

      {location.state?.sent && !winner && <div className="mt-4"><Alert variant="success">Request sent. Installers usually reply within a few days.</Alert></div>}
      {winner && (
        <div className="mt-4"><Alert variant="success">
          You accepted {winner.company_name}'s quotation. Your phone number and email have been shared with them, and the other quotations were declined.
        </Alert></div>
      )}

      <div className="mt-4 rounded-xl border border-stone-200 bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold capitalize text-ink">{request.property_type} · {request.city}, {request.state}</h1>
          <Badge tone={open ? 'green' : 'blue'}>{open ? 'Open' : 'Accepted'}</Badge>
        </div>
        <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{request.description}</p>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
          {budget && <div><dt className="inline text-stone-500">Budget: </dt><dd className="inline font-medium text-ink">{budget}</dd></div>}
          <div><dt className="inline text-stone-500">Sent: </dt><dd className="inline font-medium text-ink">{formatDate(request.created_at)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          Sent to: {(request.installers || []).map((i) => i.company_name).join(', ')}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink">Quotations</h2>
        <p className="text-xs text-stone-500">{quotations.length} of {(request.installers || []).length} installers replied · cheapest first</p>
      </div>

      {quotations.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">No quotations yet</p>
          <p className="mt-1 text-sm text-stone-500">When an installer replies, the quotation shows up here.</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {quotations.map((q) => {
            const canAccept = open && q.status === 'submitted' && !isExpired(q)
            return (
              <li key={q.id} className={`rounded-xl border bg-surface p-5 ${q.status === 'accepted' ? 'border-green-300 bg-green-50/40' : 'border-stone-200'}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <Link to={`/installers/${q.installer_id}`} className="text-base font-semibold text-ink hover:text-link hover:underline">{q.company_name}</Link>
                    <p className="mt-1 text-2xl font-semibold text-ink">{formatNaira(q.amount)}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {statusBadge(q)}
                      {q.id === cheapest && <Badge tone="blue">Lowest price</Badge>}
                    </div>
                  </div>
                  {canAccept && <div className="sm:w-40"><Button onClick={() => { setAcceptError(''); setConfirming(q) }}>Accept</Button></div>}
                </div>
                <p className="mt-4 text-sm text-stone-700">{q.system_description}</p>
                <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
                  <div><dt className="inline text-stone-500">Installation time: </dt><dd className="inline font-medium text-ink">{q.estimated_duration_days} day{q.estimated_duration_days === 1 ? '' : 's'}</dd></div>
                  <div><dt className="inline text-stone-500">Valid until: </dt><dd className="inline font-medium text-ink">{formatDate(`${q.valid_until}T00:00:00`)}</dd></div>
                </dl>
                {q.notes && <p className="mt-3 text-sm text-stone-600"><span className="text-stone-500">Notes: </span>{q.notes}</p>}
              </li>
            )
          })}
        </ul>
      )}

      {winner && (
        <div className="mt-8 rounded-xl border border-stone-200 bg-cream p-5">
          <h2 className="text-base font-semibold text-ink">What next?</h2>
          <p className="mt-1 text-sm text-stone-600">After the work is done, tell other customers how it went.</p>
          <Link to={`/customer/requests/${request.id}/review?quotation=${winner.id}`} className="mt-3 inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">Review {winner.company_name}</Link>
        </div>
      )}

      {confirming && (
        <ConfirmDialog title={`Accept ${confirming.company_name}?`} confirmLabel="Yes, accept" busy={busy} error={acceptError} onConfirm={handleAccept} onCancel={() => setConfirming(null)}>
          <p>You are accepting a quotation of <strong>{formatNaira(confirming.amount)}</strong>.</p>
          <p>This closes the request and declines the other quotations. It can't be undone.</p>
          <p>Your email and phone number will be shared with {confirming.company_name} so they can contact you.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
