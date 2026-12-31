import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ArticleCard from '../../components/ArticleCard'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getCategories, listArticles } from '../../api/learning'

function SearchBox({ initial, onSearch }) {
  const [value, setValue] = useState(initial)
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSearch(value) }} className="flex gap-2">
      <label htmlFor="learn-search" className="sr-only">Search guides</label>
      <input id="learn-search" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Search guides"
        className="w-full rounded-lg border border-stone-300 bg-surface px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:w-80" />
      <button className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">Search</button>
    </form>
  )
}

export default function Learn() {
  usePageTitle('Learn about solar')
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const category = params.get('category') || ''
  const q = params.get('q') || ''
  const categories = useApi(() => getCategories(), [])
  const { data, loading, error, reload } = useApi(() => listArticles({ category, q, page }), [params.toString()])

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const chip = (active) => `rounded-full border px-4 py-1.5 text-sm font-medium ${active ? 'border-brand bg-brand text-on-brand' : 'border-stone-300 bg-surface text-stone-700 hover:bg-stone-50'}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold text-ink">Learn about solar</h1>
      <p className="mt-1 text-sm text-stone-500">Plain-language guides from the Solar Match team.</p>

      <div className="mt-6 flex flex-col gap-4">
        <SearchBox key={q} initial={q} onSearch={(value) => update({ q: value.trim() })} />
        <div className="flex flex-wrap gap-2">
          <button className={chip(!category)} onClick={() => update({ category: '' })}>All</button>
          {(categories.data || []).map((c) => (
            <button key={c.value} className={chip(category === c.value)} onClick={() => update({ category: c.value })}>{c.label}</button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        {loading && <Spinner label="Loading guides..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (
          <>
            {data.results.length === 0 ? (
              <EmptyState title="No guides found" text="Try a different word or choose another category." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.results.map((article) => <ArticleCard key={article.id} article={article} />)}
              </div>
            )}
            <Pagination data={data} page={page} onPageChange={(n) => { update({ page: String(n) }); window.scrollTo({ top: 0 }) }} />
          </>
        )}
      </div>
    </div>
  )
}
