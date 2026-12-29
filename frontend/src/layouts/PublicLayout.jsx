import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { homeForRole } from '../routes/roleHome'

export default function PublicLayout() {
  const { user, loading, logout } = useAuth()
  const link = 'text-sm font-medium text-gray-700 hover:text-brand'

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-stone-200">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-extrabold text-white">S</span>
            <span className="text-lg font-bold text-ink">Solar Match</span>
          </Link>
          <div className="flex items-center gap-5">
            <Link to="/installers" className={link}>Installers</Link>
            <Link to="/learn" className={link}>Learn</Link>
            {!loading && user && (
              <>
                <Link to={homeForRole(user.role)} className={link}>Dashboard</Link>
                <button onClick={logout} className={link}>Log out</button>
              </>
            )}
            {!loading && !user && (
              <>
                <Link to="/login" className={link}>Log in</Link>
                <Link to="/register" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-stone-200 py-6 text-center text-sm text-gray-500">
        Solar Match. Making reliable solar energy easier to access.
      </footer>
    </div>
  )
}
