import { useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listMyQuotations } from '../../api/installer'
import { formatDate, formatNaira } from '../../utils/format'
import { quotationStatus } from '../../utils/quotes'

export default function MyQuotations() {
  usePageTitle('My quotations')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi(() => listMyQuotations(page), [page])

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-ink">My quotations</h1>
      <p className="mt-1 text-sm text-stone-500">Every quotation you have sent, newest first.</p>

      <div className="mt-6">
        {loading && <Spinner label="Loading your quotations..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title="No quotations yet" text="Open a request in your inbox and send your price.">
            <Link to="/installer/inbox" className="inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">Go to inbox</Link>
          </EmptyState>
        ) : (
          <>
            <ul className="space-y-3">
              {data.results.map((q) => {
                const s = quotationStatus(q)
                return (
                  <li key={q.id} className={`rounded-xl border bg-surface p-5 ${q.status === 'accepted' ? 'border-green-300' : 'border-stone-200'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-2xl font-semibold text-ink">{formatNaira(q.amount)}</p>
                        <p className="mt-1 text-xs text-stone-500">Sent {formatDate(q.created_at)}</p>
                      </div>
                      <Badge tone={s.tone}>{s.label}</Badge>
                    </div>
                    <p className="mt-3 text-sm text-stone-700">{q.system_description}</p>
                    <p className="mt-2 text-sm text-stone-500">{q.estimated_duration_days} day{q.estimated_duration_days === 1 ? '' : 's'} · valid until {formatDate(`${q.valid_until}T00:00:00`)}</p>
                    {q.notes && <p className="mt-2 text-sm text-stone-600"><span className="text-stone-500">Notes: </span>{q.notes}</p>}
                    {q.status === 'accepted' && <Link to="/installer/inbox?status=accepted" className="mt-3 inline-block text-sm font-semibold text-link hover:underline">See the customer's contact details</Link>}
                  </li>
                )
              })}
            </ul>
            <Pagination data={data} page={page} onPageChange={setPage} />
          </>
        ))}
      </div>
    </div>
  )
}
