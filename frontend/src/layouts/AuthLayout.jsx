import { Link, Outlet } from 'react-router-dom'

const POINTS = ['Verified installers across Oyo, Lagos and Abuja', 'Compare quotes side by side', 'Reviews from real homeowners']

function Logo({ light = false }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg font-extrabold ${light ? 'bg-white text-brand' : 'bg-brand text-white'}`}>S</span>
      <span className={`text-lg font-bold ${light ? 'text-white' : 'text-ink'}`}>Solar Match</span>
    </span>
  )
}

// variant "split": brand panel + form (login, register). variant "center": a card on a cream page.
export default function AuthLayout({ variant = 'split' }) {
  if (variant === 'center') {
    return (
      <div className="flex min-h-screen flex-col bg-[#F6F4F1] px-4 py-6">
        <Link to="/" aria-label="Solar Match home"><Logo /></Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 sm:p-8">
            <Outlet />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-[40%] max-w-xl flex-col justify-between bg-[#A82020] p-12 text-white lg:flex">
        <Link to="/" aria-label="Solar Match home"><Logo light /></Link>
        <div>
          <h2 className="text-4xl font-semibold leading-tight">
            Making reliable solar
            <br />
            energy easier to access.
          </h2>
          <ul className="mt-8 space-y-3 text-sm text-red-100">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 shrink-0 bg-red-100" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-red-200">© 2026 Solar Match</p>
      </aside>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 block lg:hidden" aria-label="Solar Match home"><Logo /></Link>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
