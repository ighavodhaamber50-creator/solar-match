import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Globe, MapPin } from 'lucide-react'
import StarRating from '../../components/ui/StarRating'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { useAuth } from '../../context/auth-context'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getInstaller, listInstallerReviews } from '../../api/installers'
import { categoryLabel, initials, websiteUrl } from '../../utils/labels'
import { formatDate, formatNaira } from '../../utils/format'

const buttonClass = 'inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark'

// Customers go to the request form (built in Step 5). Visitors log in first. Installers and admins see no button.
function QuoteButton({ installerId }) {
  const { user } = useAuth()
  const location = useLocation()
  if (user && user.role !== 'customer') return null
  if (!user) return <Link to="/login" state={{ from: location }} className={buttonClass}>Log in to request a quote</Link>
  return <Link to={`/customer/requests/new?installer=${installerId}`} className={buttonClass}>Request a quote</Link>
}

export default function InstallerProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const [reviewPage, setReviewPage] = useState(1)
  const installer = useApi(() => getInstaller(id), [id])
  const reviews = useApi(() => listInstallerReviews(id, reviewPage), [id, reviewPage])
  usePageTitle(installer.data?.company_name || 'Installer')

  if (installer.loading && !installer.data) return <Spinner label="Loading installer..." />
  if (installer.error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState message={installer.error} onRetry={installer.reload} />
        <Link to="/installers" className="mt-4 inline-block text-sm font-semibold text-link hover:underline">Back to all installers</Link>
      </div>
    )
  }

  const i = installer.data
  const services = i.services || []

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/installers" className="text-sm text-stone-500 hover:text-link">&larr; All installers</Link>

      <div className="mt-4 flex flex-col gap-5 rounded-xl border border-stone-200 bg-surface p-6 sm:flex-row sm:items-center">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-2xl font-bold text-link">{initials(i.company_name)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-ink">{i.company_name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-600">
            <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden="true" />{[i.city, i.state].filter(Boolean).join(', ')}</span>
            {i.years_in_business != null && <span>{i.years_in_business} years in business</span>}
            {i.website && (
              <a href={websiteUrl(i.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-link hover:underline">
                <Globe size={14} aria-hidden="true" />{i.website}
              </a>
            )}
          </div>
          <div className="mt-2"><StarRating rating={i.average_rating} count={i.review_count} size={16} /></div>
        </div>
        <QuoteButton installerId={i.id} />
      </div>

      {/* Shown only to customers, and only once the API sends this installer's user_id */}
      {i.user_id && user?.role === 'customer' && (
        <p className="mt-2 text-right text-xs">
          <Link to={`/report?user=${i.user_id}&name=${encodeURIComponent(i.company_name)}`} className="text-stone-400 hover:text-link">Report this installer</Link>
        </p>
      )}

      {i.description && (
        <section className="mt-6 rounded-xl border border-stone-200 bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">About</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-stone-700">{i.description}</p>
        </section>
      )}

      <section className="mt-6 rounded-xl border border-stone-200 bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">Services</h2>
        {services.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">This installer has not listed services yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-stone-200">
            {services.map((s) => (
              <li key={s.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{s.name}</p>
                  <span className="mt-1 inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-stone-700">{categoryLabel(s.category)}</span>
                  {s.description && <p className="mt-2 text-sm text-stone-600">{s.description}</p>}
                </div>
                <p className="shrink-0 text-sm font-semibold text-ink">{s.starting_price != null ? `From ${formatNaira(s.starting_price)}` : 'Ask for a price'}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-stone-200 bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">Reviews</h2>
          {reviews.data && <StarRating rating={reviews.data.average_rating} count={reviews.data.review_count} />}
        </div>
        {reviews.loading && <p className="mt-4 text-sm text-stone-500">Loading reviews...</p>}
        {reviews.error && <div className="mt-4"><ErrorState message={reviews.error} onRetry={reviews.reload} /></div>}
        {reviews.data && reviews.data.results.length === 0 && (
          <div className="mt-4"><EmptyState title="No reviews yet" text="Customers can review an installer after accepting one of its quotations." /></div>
        )}
        {reviews.data && reviews.data.results.length > 0 && (
          <ul className="mt-2 divide-y divide-stone-200">
            {reviews.data.results.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-sm font-semibold text-ink">{r.reviewer_name}</span>
                  <StarRating rating={r.rating} />
                  <span className="text-xs text-stone-400">{formatDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-stone-700">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
        <Pagination data={reviews.data} page={reviewPage} onPageChange={setReviewPage} />
      </section>
    </div>
  )
}
