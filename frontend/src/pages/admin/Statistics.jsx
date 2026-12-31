import { Link } from 'react-router-dom'
import ErrorState from '../../components/ui/ErrorState'
import Spinner from '../../components/ui/Spinner'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getStats } from '../../api/admin'
import { formatNumber } from '../../utils/format'

// One labelled horizontal bar per row. The bar length is the value compared with the largest value in the group.
function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-wide text-stone-500">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="mt-2 flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 text-stone-600">{r.label}</span>
          <span className="h-2.5 flex-1 rounded-full bg-muted">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: r.color }} />
          </span>
          <span className="w-14 text-right font-semibold text-ink">{formatNumber(r.value)}</span>
        </div>
      ))}
    </div>
  )
}

const RED = 'var(--color-brand)'
const PALE = 'var(--color-stone-300)'

export default function Statistics() {
  usePageTitle('Platform statistics')
  const { data: s, loading, error, reload } = useApi(() => getStats(), [])

  if (loading) return <Spinner label="Loading statistics..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const n = (value) => value ?? 0
  const cards = [
    ['Registered users', n(s.users?.total), `${formatNumber(n(s.users?.active))} active`],
    ['Approved installers', n(s.installers?.approved), `${n(s.installers?.pending)} pending`],
    ['Open requests', n(s.quotation_requests?.open), `${n(s.quotation_requests?.accepted)} accepted`],
    ['Quotations accepted', n(s.quotations?.accepted), `${n(s.quotations?.submitted)} awaiting a decision`],
  ]
  const attention = [
    [n(s.installers?.pending), 'installer applications waiting', '/admin/applications'],
    [n(s.reports?.open), 'open reports to resolve', '/admin/reports'],
    [n(s.reviews?.hidden), 'hidden reviews', '/admin/reviews'],
  ]

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold text-ink">Platform statistics</h1>
      <p className="mt-1 text-sm text-stone-500">Where Solar Match stands today.</p>

      <dl className="mt-6 grid divide-y divide-stone-200 rounded-xl border border-stone-200 bg-surface sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {cards.map(([label, value, note]) => (
          <div key={label} className="p-5">
            <dt className="text-xs font-medium text-stone-500">{label}</dt>
            <dd className="mt-1"><span className="text-3xl font-semibold text-ink">{formatNumber(value)}</span><span className="mt-0.5 block text-xs text-stone-500">{note}</span></dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="space-y-6 rounded-xl border border-stone-200 bg-surface p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-ink">Platform breakdown</h2>
          <Bars title="USERS BY ROLE" rows={[
            { label: 'Customers', value: n(s.users?.by_role?.customer), color: RED },
            { label: 'Installers', value: n(s.users?.by_role?.installer), color: PALE },
            { label: 'Admins', value: n(s.users?.by_role?.admin), color: PALE },
          ]} />
          <Bars title="INSTALLER PROFILES" rows={[
            { label: 'Approved', value: n(s.installers?.approved), color: RED },
            { label: 'Pending', value: n(s.installers?.pending), color: PALE },
            { label: 'Rejected', value: n(s.installers?.rejected), color: PALE },
          ]} />
          <p className="text-xs text-stone-500">
            {formatNumber(n(s.assessments?.total))} assessments run · {formatNumber(n(s.reviews?.visible))} visible reviews
          </p>
        </section>

        <section className="rounded-xl border border-stone-200 bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Needs attention</h2>
          <ul className="mt-2 divide-y divide-stone-200">
            {attention.map(([count, label, to]) => (
              <li key={label}>
                <Link to={to} className="flex items-center gap-3 py-3.5 text-sm hover:text-link">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${count > 0 ? 'bg-brand-tint text-link' : 'bg-muted text-stone-500'}`}>{count}</span>
                  <span className="font-medium text-ink">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
