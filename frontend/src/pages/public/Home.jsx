import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import InstallerCard from '../../components/InstallerCard'
import ArticleCard from '../../components/ArticleCard'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listInstallers } from '../../api/installers'
import { listArticles } from '../../api/learning'

const STEPS = [
  ['Describe your needs', 'Run a solar assessment to see what size system your home or business needs.'],
  ['Pick up to 5 installers', 'Choose verified installers and send them one request.'],
  ['Compare quotations', 'See every price side by side, cheapest first.'],
  ['Accept and review', 'Accept the quotation you like, then rate the installer after the job.'],
]

export default function Home() {
  usePageTitle('')
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const installers = useApi(() => listInstallers({ page: 1 }), [])
  const articles = useApi(() => listArticles({ page: 1 }), [])

  function handleSearch(event) {
    event.preventDefault()
    navigate(query.trim() ? `/installers?q=${encodeURIComponent(query.trim())}` : '/installers')
  }

  return (
    <div>
      <section className="bg-[#FBF8F4] px-4 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-semibold leading-tight text-ink sm:text-5xl">Making reliable solar energy easier to access.</h1>
          <p className="mt-4 text-lg text-stone-600">Find verified solar installers across Nigeria, compare their quotations and choose with confidence.</p>
          <form onSubmit={handleSearch} className="mx-auto mt-8 flex max-w-xl flex-col gap-2 sm:flex-row">
            <label htmlFor="home-search" className="sr-only">Search installers by company name</label>
            <input id="home-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search installers by company name"
              className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
            <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark">
              <Search size={16} aria-hidden="true" /> Search
            </button>
          </form>
          <p className="mt-4 text-sm text-stone-500">
            Not sure what you need? <Link to="/customer/assessment" className="font-semibold text-brand hover:underline">Run a solar assessment</Link>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-semibold text-ink">How it works</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBEAE7] text-sm font-bold text-brand">{i + 1}</span>
              <h3 className="mt-3 text-base font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-sm text-stone-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-ink">Verified installers</h2>
          <Link to="/installers" className="text-sm font-semibold text-brand hover:underline">See all installers</Link>
        </div>
        <div className="mt-6">
          {installers.loading && <Spinner label="Loading installers..." />}
          {installers.error && <ErrorState message={installers.error} onRetry={installers.reload} />}
          {installers.data && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {installers.data.results.slice(0, 3).map((installer) => <InstallerCard key={installer.id} installer={installer} />)}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-ink">Learn about solar</h2>
          <Link to="/learn" className="text-sm font-semibold text-brand hover:underline">All guides</Link>
        </div>
        <div className="mt-6">
          {articles.loading && <Spinner label="Loading guides..." />}
          {articles.error && <ErrorState message={articles.error} onRetry={articles.reload} />}
          {articles.data && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {articles.data.results.slice(0, 3).map((article) => <ArticleCard key={article.id} article={article} />)}
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#A82020] px-4 py-12 text-center text-white">
        <h2 className="text-2xl font-semibold">Are you a solar installer?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-red-100">Create a business profile, get verified and start receiving quotation requests from customers.</p>
        <Link to="/register" className="mt-6 inline-block rounded-lg bg-white px-5 py-3 text-sm font-semibold text-brand hover:bg-red-50">Join as an installer</Link>
      </section>
    </div>
  )
}
