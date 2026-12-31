import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import StatusBanner from '../../components/installer/StatusBanner'
import ErrorState from '../../components/ui/ErrorState'
import Spinner from '../../components/ui/Spinner'
import { useAuth } from '../../context/auth-context'
import { useInstaller } from '../../context/installer-context'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listInbox, listMyQuotations, listMyServices } from '../../api/installer'

export default function Overview() {
  usePageTitle('Dashboard')
  const { user } = useAuth()
  const { profile, loading, error, reload } = useInstaller()
  const approved = profile?.verification_status === 'approved'
  const services = useApi(() => (profile ? listMyServices() : Promise.resolve([])), [Boolean(profile)])
  const inbox = useApi(() => (approved ? listInbox({ status: 'open' }) : Promise.resolve(null)), [approved])
  const mine = useApi(() => (approved ? listMyQuotations(1) : Promise.resolve(null)), [approved])

  if (loading) return <Spinner label="Loading your dashboard..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const steps = [
    { done: Boolean(profile), label: 'Create your business profile', to: '/installer/profile' },
    { done: (services.data || []).length > 0, label: 'Add the services you offer', to: '/installer/services' },
    { done: approved, label: 'Get approved by an admin', to: '/installer/profile' },
    { done: (mine.data?.count || 0) > 0, label: 'Reply to a request with a quotation', to: '/installer/inbox' },
  ]

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-ink">{profile ? profile.company_name : `Welcome${user.first_name ? `, ${user.first_name}` : ''}`}</h1>
      <p className="mt-1 text-sm text-stone-500">Your installer dashboard.</p>

      <div className="mt-5">
        {profile ? <StatusBanner profile={profile} /> : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">You have not created a business profile yet.</p>
            <Link to="/installer/profile" className="mt-1 inline-block font-semibold underline">Create it now</Link>
          </div>
        )}
      </div>

      {approved && (
        <dl className="mt-6 grid divide-y divide-stone-200 rounded-xl border border-stone-200 bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-5"><dt className="text-xs font-medium text-stone-500">Open requests</dt><dd className="mt-1 text-3xl font-semibold text-ink">{inbox.data?.count ?? '-'}</dd></div>
          <div className="p-5"><dt className="text-xs font-medium text-stone-500">Quotations sent</dt><dd className="mt-1 text-3xl font-semibold text-ink">{mine.data?.count ?? '-'}</dd></div>
        </dl>
      )}

      <section className="mt-6 rounded-xl border border-stone-200 bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Getting started</h2>
        <ol className="mt-3 divide-y divide-stone-200">
          {steps.map((s) => (
            <li key={s.label}>
              <Link to={s.to} className="flex items-center gap-3 py-3 text-sm">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.done ? 'bg-green-600 text-white' : 'border border-stone-300 text-transparent'}`}><Check size={14} /></span>
                <span className={s.done ? 'text-stone-500 line-through' : 'font-medium text-ink'}>{s.label}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
