import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from '../components/ui/Logo'
import ThemeToggle from '../components/ui/ThemeToggle'
import { useAuth } from '../context/auth-context'
import { homeForRole } from '../routes/roleHome'

const GUEST_LINKS = [['/', 'Home', true], ['/installers', 'Installers'], ['/learn', 'Learn']]
// After login, each role sees the pages it actually uses. "Account" opens that person's details.
const MEMBER_LINKS = {
  customer: [['/', 'Home', true], ['/installers', 'Find Installers'], ['/customer/assessment', 'Assessment'], ['/customer/requests', 'My Requests'], ['/learn', 'Learn'], ['/customer/profile', 'Account']],
  installer: [['/', 'Home', true], ['/installers', 'Installers'], ['/installer/inbox', 'Inbox'], ['/installer/quotations', 'My Quotations'], ['/learn', 'Learn'], ['/installer/profile', 'Account']],
  admin: [['/', 'Home', true], ['/installers', 'Installers'], ['/admin/users', 'Users'], ['/learn', 'Learn']],
}
const gold = 'rounded-full bg-brand px-5 py-2 text-sm font-bold text-on-brand hover:bg-brand-dark'
const plain = 'text-sm font-semibold text-white/80 hover:text-white'

export default function PublicLayout() {
  const { user, loading, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const LINKS = (user && MEMBER_LINKS[user.role]) || GUEST_LINKS
  const navClass = ({ isActive }) =>
    `border-b-2 py-1 text-sm font-semibold ${isActive ? 'border-brand text-brand' : 'border-transparent text-white/80 hover:text-white'}`

  const account = !loading && (user ? (
    <>
      <Link to={homeForRole(user.role)} className={gold} onClick={() => setOpen(false)}>Dashboard</Link>
      <button onClick={logout} className={plain}>Log out</button>
    </>
  ) : (
    <>
      <Link to="/login" className={plain} onClick={() => setOpen(false)}>Log in</Link>
      <Link to="/register" className={gold} onClick={() => setOpen(false)}>Sign up</Link>
    </>
  ))

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 bg-hero text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" aria-label="Solar Match home"><Logo onDark /></Link>
          <div className="hidden items-center gap-5 lg:flex">
            {LINKS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={navClass}>{label}</NavLink>)}
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle className="text-white/80 hover:bg-white/10" />
            <div className="hidden items-center gap-4 lg:flex">{account}</div>
            <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
              {open ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </nav>
        {open && (
          <div className="space-y-4 border-t border-white/10 px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              {LINKS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className="text-sm font-semibold text-white/90">{label}</NavLink>)}
            </div>
            <div className="flex items-center gap-4">{account}</div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-hero text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo onDark />
            <p className="mt-2 text-sm text-white/70">Making reliable solar energy easier to access.</p>
          </div>
          <div className="flex gap-6 text-sm font-semibold text-white/80">
            <Link to="/installers" className="hover:text-white">Installers</Link>
            <Link to="/learn" className="hover:text-white">Learn</Link>
            <Link to="/login" className="hover:text-white">Log in</Link>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs text-white/50">© 2026 Solar Match. All rights reserved.</p>
      </footer>
    </div>
  )
}
