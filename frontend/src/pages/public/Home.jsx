import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, ClipboardList, MapPin, Scale, Search, ShieldCheck, Star } from 'lucide-react'
import SolarHero from '../../components/SolarHero'
import InstallerCard from '../../components/InstallerCard'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listInstallers } from '../../api/installers'
import { listArticles } from '../../api/learning'
import { formatDate, formatNumber } from '../../utils/format'

const TRUST = [
  [ShieldCheck, 'Verified installers', 'Approved by an admin'],
  [Scale, 'Compare quotations', 'Prices side by side'],
  [BookOpen, 'Learn about solar', 'Plain-language guides'],
  [Star, 'Real reviews', 'From customers who hired them'],
  [ClipboardList, 'Solar assessment', 'Estimate your system size'],
]
const card = 'rounded-2xl border border-stone-200 bg-surface p-5'

export default function Home() {
  usePageTitle('')
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const installers = useApi(() => listInstallers({ page: 1 }), [])
  const articles = useApi(() => listArticles({ page: 1 }), [])

  function handleSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (state.trim()) params.set('state', state.trim())
    navigate(params.toString() ? `/installers?${params}` : '/installers')
  }

  const stats = [
    [installers.data ? formatNumber(installers.data.count) : '-', 'Verified installers'],
    [articles.data ? formatNumber(articles.data.count) : '-', 'Solar guides'],
    ['Up to 5', 'Quotations per request'],
  ]

  return (
    <div>
      <section className="bg-hero text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-6 pt-12 lg:grid-cols-2 lg:pt-16">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
              Making reliable <span className="text-brand">solar energy</span> easier to access.
            </h1>
            <p className="mt-4 max-w-lg text-lg text-white/80">
              Connect with verified solar installers, compare quotations and power your home or business with clean energy.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/installers" className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-on-brand hover:bg-brand-dark">
                Find installers <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/learn" className="inline-flex items-center rounded-full border-2 border-brand px-6 py-3 text-sm font-bold text-brand hover:bg-brand/10">Learn more</Link>
            </div>
          </div>
          <SolarHero className="mx-auto w-full max-w-md lg:max-w-none" />
        </div>

        <div className="mx-auto max-w-6xl px-4 pb-10">
          <form onSubmit={handleSearch} className="flex flex-col gap-2 rounded-2xl bg-surface p-2 sm:flex-row sm:items-center">
            <label className="flex flex-1 items-center gap-2 px-3">
              <Search size={18} className="shrink-0 text-stone-500" aria-hidden="true" />
              <span className="sr-only">Search installers by company name</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search installers by company name" className="w-full bg-transparent py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none" />
            </label>
            <label className="flex items-center gap-2 border-stone-200 px-3 sm:w-56 sm:border-l">
              <MapPin size={18} className="shrink-0 text-stone-500" aria-hidden="true" />
              <span className="sr-only">State</span>
              <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State, e.g. Lagos" className="w-full bg-transparent py-2.5 text-sm text-ink placeholder:text-stone-400 focus:outline-none" />
            </label>
            <button className="rounded-xl bg-brand px-8 py-3 text-sm font-bold text-on-brand hover:bg-brand-dark">Search</button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-8">
        <ul className="grid gap-5 rounded-2xl border border-stone-200 bg-surface p-5 sm:grid-cols-2 lg:grid-cols-5">
          {TRUST.map(([Icon, title, note]) => (
            <li key={title} className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-link"><Icon size={22} aria-hidden="true" /></span>
              <span><span className="block text-sm font-bold text-ink">{title}</span><span className="block text-xs text-stone-500">{note}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-ink">Popular solar installers</h2>
            <p className="text-sm text-stone-500">Trusted professionals, approved by Solar Match.</p>
          </div>
          <Link to="/installers" className="text-sm font-bold text-link hover:underline">View all</Link>
        </div>
        <div className="mt-5">
          {installers.loading && <Spinner label="Loading installers..." />}
          {installers.error && <ErrorState message={installers.error} onRetry={installers.reload} />}
          {installers.data && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {installers.data.results.slice(0, 3).map((installer) => <InstallerCard key={installer.id} installer={installer} />)}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-10 lg:grid-cols-3">
        <div className={card}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink">Solar education</h2>
            <Link to="/learn" className="text-sm font-bold text-link hover:underline">View all</Link>
          </div>
          <p className="text-sm text-stone-500">Learn, understand and make informed decisions.</p>
          {articles.loading && <Spinner label="Loading guides..." />}
          {articles.error && <ErrorState message={articles.error} onRetry={articles.reload} />}
          {articles.data && (
            <ul className="mt-3 divide-y divide-stone-200">
              {articles.data.results.slice(0, 3).map((a) => (
                <li key={a.id}>
                  <Link to={`/learn/${a.slug}`} className="block py-3 hover:text-link">
                    <span className="block text-sm font-semibold text-ink">{a.title}</span>
                    <span className="block text-xs text-stone-500">{a.category_label} · {formatDate(a.published_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${card} flex flex-col`}>
          <h2 className="text-lg font-bold text-ink">Quick assessment</h2>
          <p className="text-sm text-stone-500">Find the right solar solution for your needs.</p>
          <p className="mt-4 text-sm text-stone-700">List the appliances you want to power and our server estimates the inverter, panels and battery you need.</p>
          <Link to="/customer/assessment" className="mt-auto inline-flex items-center justify-center gap-2 self-start rounded-full bg-brand px-6 py-3 text-sm font-bold text-on-brand hover:bg-brand-dark">
            Take assessment <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className={card}>
          <h2 className="text-lg font-bold text-ink">Solar Match in numbers</h2>
          <p className="text-sm text-stone-500">Live figures from the platform.</p>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            {stats.map(([value, label]) => (
              <div key={label} className="rounded-xl bg-cream p-3">
                <dd className="text-xl font-extrabold text-ink">{value}</dd>
                <dt className="mt-1 text-xs text-stone-500">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-hero px-4 py-12 text-center text-white">
        <h2 className="text-2xl font-bold">Are you a solar installer?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-white/80">Create a business profile, get verified and start receiving quotation requests from customers.</p>
        <Link to="/register" className="mt-6 inline-block rounded-full bg-brand px-6 py-3 text-sm font-bold text-on-brand hover:bg-brand-dark">Join Solar Match today</Link>
      </section>
    </div>
  )
}
