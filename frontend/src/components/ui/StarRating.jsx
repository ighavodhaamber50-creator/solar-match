import { Star } from 'lucide-react'

export default function StarRating({ rating, count, size = 14 }) {
  if (rating == null) return <span className="text-xs text-stone-400">No reviews yet</span>
  const value = Number(rating)
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={size} className={n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-stone-300'} />
        ))}
      </span>
      <span className="text-sm font-semibold text-ink">{value.toFixed(1)}</span>
      {count != null && <span className="text-xs text-stone-500">({count})</span>}
      <span className="sr-only">Rated {value.toFixed(1)} out of 5{count != null ? ` from ${count} reviews` : ''}</span>
    </span>
  )
}
