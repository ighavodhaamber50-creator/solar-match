import { Link, useParams } from 'react-router-dom'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import SimpleMarkdown from '../../components/ui/SimpleMarkdown'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getArticle } from '../../api/learning'
import { formatDate } from '../../utils/format'

export default function Article() {
  const { slug } = useParams()
  const { data, loading, error, reload } = useApi(() => getArticle(slug), [slug])
  usePageTitle(data?.title || 'Guide')

  if (loading && !data) return <Spinner label="Loading guide..." />
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState message={error} onRetry={reload} />
        <Link to="/learn" className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">Back to all guides</Link>
      </div>
    )
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <Link to="/learn" className="text-sm text-stone-500 hover:text-brand">&larr; All guides</Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-brand">{data.category_label}</p>
      <h1 className="mt-2 text-3xl font-semibold leading-tight text-ink">{data.title}</h1>
      <p className="mt-2 text-sm text-stone-400">{formatDate(data.published_at)}</p>
      {data.summary && <p className="mt-6 text-lg text-stone-600">{data.summary}</p>}
      <div className="mt-8"><SimpleMarkdown text={data.body} /></div>
      <div className="mt-12 rounded-xl border border-stone-200 bg-[#FBF8F4] p-6 text-center">
        <p className="text-base font-semibold text-ink">Ready to compare prices?</p>
        <Link to="/installers" className="mt-3 inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">Find an installer</Link>
      </div>
    </article>
  )
}
