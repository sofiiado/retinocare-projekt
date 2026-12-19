import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import Loading from '../components/Loading'
import TwoFactorSetup from '../components/TwoFactorSetup'
import { t } from '../i18n'

export default function SetupTwoFactor() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const [enabledHere, setEnabledHere] = useState(false)

  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  if (!user.mfa_setup_required && !enabledHere) return <Navigate to="/" replace />

  return (
    <AuthLayout>
      <h2 className="mb-1">{t('Włącz logowanie dwuetapowe')}</h2>
      <p className="text-muted">
        {user.role === 'admin'
          ? t('Witaj, {name}! Konto administratora daje dostęp do danych o zdrowiu wielu osób, dlatego logowanie wymaga też kodu z telefonu.', { name: user.first_name })
          : t('Witaj, {name}! Konto lekarza daje dostęp do danych o zdrowiu wielu osób, dlatego logowanie wymaga też kodu z telefonu.', { name: user.first_name })}
      </p>
      <TwoFactorSetup onEnabled={() => setEnabledHere(true)} onDone={() => navigate('/', { replace: true })} />
      <button type="button" className="btn btn-link w-100 mt-3 text-muted" onClick={logout}>{t('Wyloguj')}</button>
    </AuthLayout>
  )
}
