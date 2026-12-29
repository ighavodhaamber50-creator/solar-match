import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Search, Sun, ClipboardList, BookOpen, User, Building2, Wrench,
  Inbox, FileText, Star, Flag, Users, FileCheck, LogOut, Menu, X,
} from 'lucide-react'
import { useAuth } from '../context/auth-context'

// The menu each role sees. Matches the Figma screens.
const NAV = {
  customer: [
    { to: '/customer', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/installers', label: 'Find Installers', icon: Search },
    { to: '/customer/assessment', label: 'Solar Assessment', icon: Sun },
    { to: '/customer/requests', label: 'My Requests', icon: ClipboardList },
    { to: '/learn', label: 'Learn', icon: BookOpen },
    { to: '/customer/profile', label: 'Profile', icon: User },
  ],
  installer: [
    { to: '/installer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/installer/profile', label: 'Business Profile', icon: Building2 },
    { to: '/installer/services', label: 'Services', icon: Wrench },
    { to: '/installer/inbox', label: 'Inbox', icon: Inbox },
    { to: '/installer/quotations', label: 'My Quotations', icon: FileText },
  ],
  admin: [
    { to: '/admin', label: 'Statistics', icon: LayoutDashboard, end: true },
    { to: '/admin/applications', label: 'Applications', icon: FileCheck },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/reviews', label: 'Reviews', icon: Star },
    { to: '/admin/reports', label: 'Reports', icon: Flag },
    { to: '/admin/learning', label: 'Learning', icon: BookOpen },
  ],
}

export default function DashboardLayout() {
  const { user, role, logout } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [welcome, setWelcome] = useState(location.state?.welcome || null)
  const items = NAV[role] || []
  const name = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email
  const initials = name.slice(0, 2).toUpperCase()

  return (
    <div className="min-h-screen bg-[#F6F4F1] md:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-stone-200 bg-[#FBF8F4] transition-transform md:static md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-2 p-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-extrabold text-white">S</span>
          <span className="text-lg font-bold text-ink">Solar Match</span>
          <button className="ml-auto md:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                  isActive ? 'bg-[#FBEAE7] font-semibold text-brand' : 'font-medium text-stone-700 hover:bg-stone-100'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-stone-200 p-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FBEAE7] text-xs font-bold text-brand">{initials}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="truncate text-xs capitalize text-stone-500">{role}</p>
          </div>
          <button onClick={logout} title="Log out" aria-label="Log out" className="text-stone-500 hover:text-brand">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-3">
          <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <p className="text-sm text-stone-500">
            Signed in as <span className="font-medium text-ink">{user.email}</span>
          </p>
        </header>
        <main className="flex-1 p-4 md:p-8">
          {welcome && (
            <div className="mb-6 flex items-start justify-between gap-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              <p>
                {welcome === 'installer'
                  ? 'Welcome to Solar Match! Create your business profile so an admin can approve it and you can start receiving requests.'
                  : 'Welcome to Solar Match! Start by finding an installer or running a solar assessment.'}
              </p>
              <button onClick={() => setWelcome(null)} aria-label="Dismiss" className="shrink-0 text-green-700">
                <X size={16} />
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
