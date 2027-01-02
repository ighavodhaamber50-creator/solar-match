import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import QuoteForm from '../../components/installer/QuoteForm'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listInbox } from '../../api/installer'
import { formatDate, formatNaira } from '../../utils/format'
import { quotationStatus } from '../../utils/quotes'

// What the little badge in the list says about a request.
function listBadge(r) {
  if (r.my_quotation) {
    const s = quotationStatus(r.my_quotation)
    return <Badge tone={s.tone}>{r.my_quotation.status === 'submitted' ? 'Quoted' : s.label}</Badge>
  }
  return r.status === 'open' ? <Badge tone="red">New</Badge> : <Badge tone="grey">Closed</Badge>
}

function budgetText(r) {
  if (r.budget_min == null && r.budget_max == null) return null
  return `${r.budget_min != null ? formatNaira(r.budget_min) : '...'} to ${r.budget_max != null ? formatNaira(r.budget_max) : '...'}`
}

function RequestPanel({ request: r, justSent, onBack, onSent }) {
  const q = r.my_quotation
  const budget = budgetText(r)
  const s = q && quotationStatus(q)

  return (
    <div className="rounded-xl border border-stone-200 bg-surface p-5 sm:p-6">
      <button onClick={onBack} className="mb-3 text-sm text-stone-500 hover:text-link lg:hidden">&larr; Back to inbox</button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold capitalize text-ink">{r.property_type} · {r.city}, {r.state}</h2>
        <Badge tone={r.status === 'open' ? 'green' : 'blue'}>{r.status === 'open' ? 'Open' : 'Closed'}</Badge>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{r.description}</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline text-stone-500">Customer: </dt><dd className="inline font-medium text-ink">{r.customer_first_name}</dd></div>
        <div><dt className="inline text-stone-500">Received: </dt><dd className="inline font-medium text-ink">{formatDate(r.created_at)}</dd></div>
        {budget && <div><dt className="inline text-stone-500">Budget: </dt><dd className="inline font-medium text-ink">{budget}</dd></div>}
      </dl>

      {/* Contact details only exist once YOUR quotation has been accepted. We show exactly what the API sends. */}
      {r.customer_contact ? (
        <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4">
          <p className="text-sm font-semibold text-green-900">Your quotation was accepted. Contact the customer:</p>
          <p className="mt-2 text-sm text-green-900">Email: <a className="font-semibold underline" href={`mailto:${r.customer_contact.email}`}>{r.customer_contact.email}</a></p>
          <p className="text-sm text-green-900">Phone: {r.customer_contact.phone_number ? <a className="font-semibold underline" href={`tel:${r.customer_contact.phone_number}`}>{r.customer_contact.phone_number}</a> : 'not provided'}</p>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-stone-200 bg-cream p-3 text-sm text-stone-600">
          <Lock size={16} className="shrink-0" aria-hidden="true" />
          Customer contact details are shared only if your quotation is accepted.
        </div>
      )}

      <div className="mt-6 border-t border-stone-200 pt-5">
        {justSent && <div className="mb-4"><Alert variant="success">Quotation sent. The customer can now compare it with the others.</Alert></div>}
        {q ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-ink">Your quotation</h3>
              <Badge tone={s.tone}>{s.label}</Badge>
            </div>
            <p className="mt-2 text-2xl font-semibold text-ink">{formatNaira(q.amount)}</p>
            <p className="mt-2 text-sm text-stone-700">{q.system_description}</p>
            <p className="mt-2 text-sm text-stone-500">{q.estimated_duration_days} day{q.estimated_duration_days === 1 ? '' : 's'} · valid until {formatDate(`${q.valid_until}T00:00:00`)}</p>
            {q.notes && <p className="mt-2 text-sm text-stone-600"><span className="text-stone-500">Notes: </span>{q.notes}</p>}
          </div>
        ) : r.status === 'open' ? (
          <div>
            <h3 className="mb-3 text-base font-semibold text-ink">Send a quotation</h3>
            <QuoteForm requestId={r.id} onSent={onSent} />
          </div>
        ) : (
          <p className="text-sm text-stone-500">The customer chose another installer before you replied, so this request is closed.</p>
        )}
      </div>
    </div>
  )
}

export default function Inbox() {
  usePageTitle('Inbox')
  const [params, setParams] = useSearchParams()
  const status = params.get('status') === 'accepted' ? 'accepted' : 'open'
  const page = Number(params.get('page')) || 1
  const selectedId = Number(params.get('request')) || null
  const [sentId, setSentId] = useState(null)
  const { data, loading, error, reload } = useApi(() => listInbox({ status, page }), [status, page])
  const selected = data?.results.find((r) => r.id === selectedId) || null

  function change(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)))
    setParams(next)
  }

  const tab = (active) => `border-b-2 px-1 pb-2 text-sm font-semibold ${active ? 'border-brand text-link' : 'border-transparent text-stone-500 hover:text-ink'}`

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold text-ink">Inbox</h1>
      <p className="mt-1 text-sm text-stone-500">Requests that customers sent to you.</p>

      <div className="mt-5 flex gap-6 border-b border-stone-200">
        <button className={tab(status === 'open')} onClick={() => change({ status: '', page: '', request: '' })}>Open</button>
        <button className={tab(status === 'accepted')} onClick={() => change({ status: 'accepted', page: '', request: '' })}>Decided</button>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className={selectedId ? 'hidden lg:block' : ''}>
          {loading && <Spinner label="Loading your inbox..." />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {!loading && data && (data.results.length === 0 ? (
            <EmptyState title={status === 'open' ? 'No open requests' : 'Nothing decided yet'} text={status === 'open' ? 'New requests from customers appear here.' : 'Requests where a customer has chosen an installer appear here.'} />
          ) : (
            <>
              <ul className="space-y-2">
                {data.results.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => change({ request: r.id })} className={`w-full rounded-xl border p-4 text-left ${r.id === selectedId ? 'border-brand bg-brand-tint' : 'border-stone-200 bg-surface hover:border-stone-400'}`}>
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold capitalize text-ink">{r.property_type} · {r.city}, {r.state}</span>
                          <span className="block text-xs text-stone-500">From {r.customer_first_name} · {formatDate(r.created_at)}</span>
                        </span>
                        {listBadge(r)}
                      </span>
                      <span className="mt-2 block line-clamp-2 text-xs text-stone-600">{r.description}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination data={data} page={page} onPageChange={(n) => change({ page: n === 1 ? '' : n, request: '' })} />
            </>
          ))}
        </div>

        <div className={selectedId ? '' : 'hidden lg:block'}>
          {selected ? (
            <RequestPanel key={selected.id} request={selected} justSent={sentId === selected.id} onBack={() => change({ request: '' })} onSent={() => { setSentId(selected.id); reload() }} />
          ) : selectedId && data ? (
            <EmptyState title="Request not on this page" text="Go back to the list and choose it again." />
          ) : (
            <div className="hidden rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center text-sm text-stone-500 lg:block">Choose a request to see the details.</div>
          )}
        </div>
      </div>
    </div>
  )
}
