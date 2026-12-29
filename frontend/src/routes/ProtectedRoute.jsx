import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { homeForRole } from './roleHome'
import Spinner from '../components/ui/Spinner'

// Wrap pages that need a login. <ProtectedRoute roles={['customer']} /> also checks the role.
export function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner label="Checking your session..." />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />
  return <Outlet />
}

// Wrap pages only for visitors (login, register). Logged-in people go to their dashboard.
export function GuestRoute() {
  const { user, loading } = useAuth()

  if (loading) return <Spinner label="Checking your session..." />
  if (user) return <Navigate to={homeForRole(user.role)} replace />
  return <Outlet />
}
