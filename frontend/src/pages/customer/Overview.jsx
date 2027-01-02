import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import InstallerCard from '../../components/InstallerCard'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import { useAuth } from '../../context/auth-context'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listAssessments, listRequests } from '../../api/customer'
import { listInstallers } from '../../api/installers'
import { formatDate, formatNumber } from '../../utils/format'

const greeting = () => {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}
const expired = (q) => new Date(`${q.valid_until}T23:59:59`) < new Date()
// A progress ring and four steps, worked out from the customer's real activity.
function Journey({ steps }) {
  const done = steps.filter((s) => s.done).length
  const pct = Math.round((done / steps.length) * 100)
  const radius = 44
  const circumference = 2 * Math.PI * radius
  return (
    <section className="mt-6 flex flex-col gap-6 rounded-xl border border-stone-200 bg-surface p-5 sm:flex-row sm:items-center">
      <div className="relative h-28 w-28 shrink-0" role="img" aria-label={`${pct} percent of your solar journey complete`}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className="stroke-stone-200" />
          <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" strokeLinecap="round" className="stroke-brand" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct / 100)} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-2xl font-extrabold text-ink">{pct}%</span>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold text-ink">Your solar journey</h2>
        <p className="text-sm text-stone-500">Track your progress and stay on course.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {steps.map((s) => {
            const row = (
              <>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.done ? 'bg-green-600 text-white' : 'border-2 border-stone-300'}`}>
                  {s.done && <Check size={14} aria-hidden="true" />}
                </span>
                <span className={s.done ? 'text-stone-500' : 'font-medium text-ink'}>{s.label}</span>
              </>
            )
            return (
              <li key={s.label}>
                {s.done || !s.to ? <span className="flex items-center gap-3 text-sm">{row}</span> : <Link to={s.to} className="flex items-center gap-3 text-sm hover:text-link">{row}</Link>}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

const primary = 'block rounded-lg bg-brand px-4 py-3 text-center text-sm font-semibold text-on-brand hover:bg-brand-dark'

export default function Overview() {
  usePageTitle('Overview')
  const { user } = useAuth()
  const requests = useApi(() => listRequests(1), [])
  const assessments = useApi(() => listAssessments(1), [])
  const installers = useApi(() => listInstallers({ page: 1 }), [])

  // These totals are worked out from the newest page of requests (up to 20), so a "+" shows when there are more.
  const list = requests.data?.results || []
  const more = requests.data?.next ? '+' : ''
  const open = list.filter((r) => r.status === 'open')
  const quotesReceived = list.reduce((sum, r) => sum + (r.quotations?.length || 0), 0)
  const waiting = open.reduce((sum, r) => sum + (r.quotations || []).filter((q) => q.status === 'submitted' && !expired(q)).length, 0)
  const latest = assessments.data?.results?.[0]

  const journey = [
    { label: 'Create your account', done: true },
    { label: 'Run a solar assessment', done: (assessments.data?.count || 0) > 0, to: '/customer/assessment' },
    { label: 'Request quotations', done: (requests.data?.count || 0) > 0, to: '/customer/requests/new' },
    { label: 'Accept a quotation', done: list.some((r) => r.status === 'accepted'), to: '/customer/requests' },
  ]

  const stats = [
    ['Open requests', `${open.length}${more}`, `${requests.data?.count ?? 0} in total`],
    ['Quotes received', `${quotesReceived}${more}`, 'across your requests'],
    ['Assessments run', String(assessments.data?.count ?? 0), latest ? `latest ${formatDate(latest.created_at)}` : 'none yet'],
  ]

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold text-ink">{greeting()}{user.first_name ? `, ${user.first_name}` : ''}</h1>
      <p className="mt-1 text-sm text-stone-500">
        {requests.data ? (waiting > 0 ? `You have ${waiting} quotation${waiting === 1 ? '' : 's'} waiting for a decision.` : 'No quotations are waiting for you right now.') : 'Loading your activity...'}
      </p>

      <dl className="mt-6 grid divide-y divide-stone-200 rounded-xl border border-stone-200 bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {stats.map(([label, value, note]) => (
          <div key={label} className="p-5">
            <dt className="text-xs font-medium text-stone-500">{label}</dt>
            <dd className="mt-1 flex items-baseline gap-2"><span className="text-3xl font-semibold text-ink">{value}</span><span className="text-xs text-stone-500">{note}</span></dd>
          </div>
        ))}
      </dl>

      <Journey steps={journey} />

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-stone-200 bg-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Recent activity</h2>
            <Link to="/customer/requests" className="text-sm font-semibold text-link hover:underline">View all</Link>
          </div>
          {requests.loading && <Spinner label="Loading..." />}
          {requests.error && <ErrorState message={requests.error} onRetry={requests.reload} />}
          {requests.data && list.length === 0 && <p className="py-8 text-center text-sm text-stone-500">No requests yet. Pick some installers and ask for quotations.</p>}
          <ul className="mt-2 divide-y divide-stone-200">
            {list.slice(0, 4).map((r) => (
              <li key={r.id}>
                <Link to={`/customer/requests/${r.id}`} className="flex items-center justify-between gap-3 py-3.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold capitalize text-ink">{r.property_type} request in {r.city}</span>
                    <span className="block text-xs text-stone-500">{r.quotations?.length || 0} of {r.installers?.length || 0} installers replied · {formatDate(r.created_at)}</span>
                  </span>
                  <Badge tone={r.status === 'accepted' ? 'blue' : 'green'}>{r.status === 'accepted' ? 'Accepted' : 'Open'}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-stone-200 bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">Quick actions</h2>
            <div className="mt-3 space-y-2">
              <Link to="/installers" className={primary}>Find an installer</Link>
              <Link to="/customer/requests/new" className="block rounded-lg border border-stone-300 px-4 py-3 text-center text-sm font-semibold text-ink hover:bg-stone-50">Request quotations</Link>
              <Link to="/customer/assessment" className="block rounded-lg border border-stone-300 px-4 py-3 text-center text-sm font-semibold text-ink hover:bg-stone-50">Start solar assessment</Link>
            </div>
          </section>
          <section className="rounded-xl border border-stone-200 bg-surface p-5">
            <h2 className="text-xs font-medium text-stone-500">Your latest assessment</h2>
            {latest ? (
              <>
                <p className="mt-1 text-2xl font-semibold text-ink">{formatNumber(latest.recommended_inverter_va)} VA</p>
                <p className="text-xs text-stone-500">recommended inverter · {formatNumber(latest.recommended_panels)} panels · {formatNumber(latest.recommended_battery_wh)} Wh battery</p>
                <Link to="/customer/assessment" className="mt-3 inline-block text-sm font-semibold text-link hover:underline">See details</Link>
              </>
            ) : (
              <p className="mt-2 text-sm text-stone-500">Run an assessment to see what size system you need.</p>
            )}
          </section>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-ink">Installers worth a look</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(installers.data?.results || []).slice(0, 3).map((i) => <InstallerCard key={i.id} installer={i} />)}
        </div>
      </section>
    </div>
  )
}
