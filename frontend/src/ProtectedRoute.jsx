import { Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Loading from './components/Loading'

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  if (user.mfa_setup_required) return <Navigate to="/setup-2fa" replace />
  if (user.must_change_password) return <Navigate to="/change-password" replace />
  if (!user.privacy_accepted_at) return <Navigate to="/consent" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}
