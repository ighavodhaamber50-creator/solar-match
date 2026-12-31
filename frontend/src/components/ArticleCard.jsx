import { Link } from 'react-router-dom'
import { formatDate } from '../utils/format'

export default function ArticleCard({ article }) {
  return (
    <Link to={`/learn/${article.slug}`} className="flex h-full flex-col rounded-xl border border-stone-200 bg-surface p-5 hover:border-stone-400">
      <p className="text-xs font-semibold uppercase tracking-wide text-link">{article.category_label}</p>
      <h3 className="mt-2 text-lg font-semibold leading-snug text-ink">{article.title}</h3>
      <p className="mt-2 line-clamp-3 text-sm text-stone-600">{article.summary}</p>
      <p className="mt-auto pt-4 text-xs text-stone-400">{formatDate(article.published_at)}</p>
    </Link>
  )
}
