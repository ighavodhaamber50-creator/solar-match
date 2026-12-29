import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import StarRating from './ui/StarRating'
import { initials, serviceTags } from '../utils/labels'

export default function InstallerCard({ installer }) {
  const { id, company_name, description, state, city, years_in_business, average_rating, review_count, services } = installer
  const tags = serviceTags(services)

  return (
    <Link to={`/installers/${id}`} className="flex h-full flex-col rounded-xl border border-stone-200 bg-white p-5 hover:border-stone-400">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#FBEAE7] text-sm font-bold text-brand">{initials(company_name)}</span>
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-ink">{company_name}</h3>
          <p className="flex items-center gap-1 text-xs text-stone-500">
            <MapPin size={12} aria-hidden="true" />
            {[city, state].filter(Boolean).join(', ')}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <StarRating rating={average_rating} count={review_count} />
        {years_in_business != null && <span className="text-xs text-stone-500">{years_in_business} yrs in business</span>}
      </div>
      {description && <p className="mt-3 line-clamp-2 text-sm text-stone-600">{description}</p>}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {tags.slice(0, 3).map((tag) => (
          <span key={tag} className="rounded-full border border-stone-200 bg-[#F6F4F1] px-2.5 py-1 text-xs font-medium text-stone-700">{tag}</span>
        ))}
        {tags.length > 3 && <span className="px-1 py-1 text-xs text-stone-500">+{tags.length - 3} more</span>}
      </div>
    </Link>
  )
}
