import { useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listRequests } from '../../api/customer'
import { formatDate } from '../../utils/format'

const primary = 'inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark'

export default function Requests() {
  usePageTitle('My requests')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi(() => listRequests(page), [page])

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">My requests</h1>
          <p className="mt-1 text-sm text-stone-500">Quotation requests you have sent, newest first.</p>
        </div>
        <Link to="/customer/requests/new" className={primary}>New request</Link>
      </div>

      <div className="mt-6">
        {loading && <Spinner label="Loading your requests..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title="No requests yet" text="Choose up to 5 installers and ask them for a quotation.">
            <Link to="/customer/requests/new" className={primary}>Request quotations</Link>
          </EmptyState>
        ) : (
          <>
            <ul className="space-y-3">
              {data.results.map((r) => {
                const replies = r.quotations?.length ?? 0
                const sent = r.installers?.length ?? 0
                return (
                  <li key={r.id}>
                    <Link to={`/customer/requests/${r.id}`} className="block rounded-xl border border-stone-200 bg-surface p-5 hover:border-stone-400">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-base font-semibold capitalize text-ink">{r.property_type} · {r.city}, {r.state}</p>
                        <Badge tone={r.status === 'accepted' ? 'blue' : 'green'}>{r.status === 'accepted' ? 'Accepted' : 'Open'}</Badge>
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm text-stone-600">{r.description}</p>
                      <p className="mt-3 text-xs text-stone-500">
                        {replies} of {sent} installer{sent === 1 ? '' : 's'} replied · sent {formatDate(r.created_at)}
                      </p>
                    </Link>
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
