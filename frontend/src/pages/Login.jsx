import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import ResendVerification from '../components/ResendVerification'
import GoogleButton from '../components/GoogleButton'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [unverified, setUnverified] = useState(false)
  const [sending, setSending] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setUnverified(false)
    setSending(true)
    try {
      const { mfaToken } = await login(email, password)
      if (mfaToken) navigate('/login/2fa', { state: { mfaToken } })
      else navigate('/')
    } catch (err) {
      const status = err.response?.status
      const reason = err.response?.headers?.['x-reason']
      if (status === 403 && reason === 'email-unverified') {
        setError(apiError(err))
        setUnverified(true)
      } else if (status === 403 && (reason === 'pending-approval' || reason === 'rejected')) {
        setError(apiError(err))
      } else if (status === 403) setError(t('Konto zostało zablokowane. Skontaktuj się z administratorem.'))
      else if (status === 429) setError(apiError(err))
      else setError(t('Zły e-mail lub hasło'))
      setSending(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit}>
        <h2 className="mb-1">{t('Witaj ponownie')}</h2>
        <p className="text-muted mb-4">{t('Zaloguj się, aby zobaczyć swoje leczenie.')}</p>
        {error && (
          <div className={`alert ${unverified ? 'alert-warning' : 'alert-danger'}`}>
            <i className={`bi bi-${unverified ? 'envelope-exclamation' : 'exclamation-circle'} me-2`} />{error}
            {unverified && <div className="mt-2"><ResendVerification email={email} /></div>}
          </div>
        )}
        <label className="form-label">{t('E-mail')}</label>
        <input className="form-control mb-3" type="email" autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} required />
        <div className="d-flex justify-content-between align-items-baseline">
          <label className="form-label">{t('Hasło')}</label>
          <Link to="/forgot-password" className="small">{t('Nie pamiętasz hasła?')}</Link>
        </div>
        <input className="form-control mb-4" type="password" autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className="btn btn-primary w-100 py-2" disabled={sending}>
          {sending ? t('Logowanie…') : t('Zaloguj')}
        </button>
        <GoogleButton />
        <p className="mt-4 text-center text-muted">{t('Nie masz konta?')} <Link to="/register">{t('Zarejestruj się')}</Link></p>
      </form>
    </AuthLayout>
  )
}
