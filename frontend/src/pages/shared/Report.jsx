import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { createReport, listMyReports } from '../../api/account'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'

const REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'fraud', label: 'Fraud or scam' },
  { value: 'abuse', label: 'Abuse or harassment' },
  { value: 'poor_work', label: 'Poor quality work' },
  { value: 'other', label: 'Something else' },
]
const reasonLabel = (v) => REASONS.find((r) => r.value === v)?.label || v

// Opened as /report?user=<user id>&name=<display name> from a profile.
export default function Report() {
  usePageTitle('Report a user')
  const [params] = useSearchParams()
  const userId = Number(params.get('user')) || null
  const name = params.get('name') || 'this user'
  const [reason, setReason] = useState('fraud')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const reports = useApi(() => listMyReports(), [sent])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const body = { reported_user_id: userId, reason }
      if (details.trim()) body.details = details.trim()
      await createReport(body)
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err)) // for example: you already have an open report about this user
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-ink">Report a user</h1>

      {!userId ? (
        <div className="mt-6"><EmptyState title="Open this page from a profile" text="Use the Report link on the person's profile so we know who you are reporting." /></div>
      ) : sent ? (
        <div className="mt-6"><Alert variant="success">Report sent. A Solar Match admin will review it. Thank you for telling us.</Alert></div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-surface p-6">
          <p className="text-sm text-stone-600">You are reporting <span className="font-semibold text-ink">{name}</span>.</p>
          <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS} />
          <Textarea label="Details (optional)" value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What happened?" />
          {error && <Alert>{error}</Alert>}
          <Button loading={busy}>Send report</Button>
        </form>
      )}

      {reports.data && reports.data.length > 0 && (
        <section className="mt-10">
          <h2 className="text-base font-semibold text-ink">Reports you have made</h2>
          <ul className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-surface">
            {reports.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="text-ink">{reasonLabel(r.reason)}</span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-stone-400">{formatDate(r.created_at)}</span>
                  <Badge tone={r.status === 'resolved' ? 'green' : 'amber'}>{r.status}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-link hover:underline">Back to home</Link>
    </div>
  )
}
