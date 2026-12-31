import { Link, Outlet } from 'react-router-dom'
import { Check } from 'lucide-react'
import Logo from '../components/ui/Logo'
import ThemeToggle from '../components/ui/ThemeToggle'
import SolarHero from '../components/SolarHero'

const POINTS = ['Verified installers across Nigeria', 'Compare quotations side by side', 'Reviews from real customers']

// variant "split": navy panel plus the form (login, register). variant "center": a card on the page (email and password pages).
export default function AuthLayout({ variant = 'split' }) {
  if (variant === 'center') {
    return (
      <div className="flex min-h-screen flex-col bg-canvas px-4 py-6">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Solar Match home"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-surface p-6 sm:p-8">
            <Outlet />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="hidden w-[44%] max-w-2xl flex-col justify-between bg-hero p-12 text-white lg:flex">
        <Link to="/" aria-label="Solar Match home"><Logo onDark /></Link>
        <div>
          <SolarHero className="mx-auto mb-8 w-full max-w-sm" />
          <h2 className="text-4xl font-extrabold leading-tight">
            Making reliable <span className="text-brand">solar energy</span> easier to access.
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-white/80">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/50">© 2026 Solar Match</p>
      </aside>
      <main className="flex flex-1 flex-col px-5 py-6">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden" aria-label="Solar Match home"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
