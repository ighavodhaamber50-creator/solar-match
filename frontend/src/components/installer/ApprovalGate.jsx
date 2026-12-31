import { Link } from 'react-router-dom'
import StatusBanner from './StatusBanner'
import Spinner from '../ui/Spinner'
import ErrorState from '../ui/ErrorState'
import EmptyState from '../ui/EmptyState'
import { useInstaller } from '../../context/installer-context'

const button = 'inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark'

// Wrap pages that only approved installers can use (inbox, quoting). Until approved, the API
// answers 403, so we show a clear screen instead of an error.
export default function ApprovalGate({ children }) {
  const { profile, loading, error, reload } = useInstaller()

  if (loading) return <Spinner label="Checking your profile..." />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!profile) {
    return (
      <EmptyState title="Create your business profile first" text="An admin has to approve your profile before you can receive requests.">
        <Link to="/installer/profile" className={button}>Create profile</Link>
      </EmptyState>
    )
  }
  if (profile.verification_status !== 'approved') {
    const rejected = profile.verification_status === 'rejected'
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <StatusBanner profile={profile} />
        <div className="rounded-xl border border-stone-200 bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">What happens next</h2>
          <ol className="mt-3 space-y-3 text-sm text-stone-700">
            {(rejected
              ? ['Update the details the admin mentioned', 'Save. Your profile returns to pending', 'An admin reviews it again']
              : ['An admin reviews your profile', 'You are approved, or told what to fix', 'Your inbox and quoting unlock']
            ).map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xs font-bold text-link">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/installer/profile" className={button}>{rejected ? 'Edit and resubmit' : 'View my profile'}</Link>
            <button onClick={reload} className="rounded-lg border border-stone-300 px-5 py-2.5 text-sm font-semibold text-ink hover:bg-stone-50">Check again</button>
          </div>
        </div>
      </div>
    )
  }
  return children
}
