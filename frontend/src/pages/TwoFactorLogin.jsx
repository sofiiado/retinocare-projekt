import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function TwoFactorLogin() {
  const { user, loginWithToken } = useAuth()
  const navigate = useNavigate()
  const mfaToken = useLocation().state?.mfaToken
  const [code, setCode] = useState('')
  const [backup, setBackup] = useState(false)
  const [error, setError] = useState('')
  const [expired, setExpired] = useState(false)
  const [sending, setSending] = useState(false)

  if (user) return <Navigate to="/" replace />
  if (!mfaToken) return <Navigate to="/login" replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      const res = await api.post('/auth/2fa/login', { mfa_token: mfaToken, code })
      await loginWithToken(res.data.access_token)
      navigate('/', { replace: true })
    } catch (err) {
      setExpired(err.response?.status === 401)
      setError(apiError(err, t('Nie udało się zalogować')))
      setCode('')
      setSending(false)
    }
  }

  function switchMode() {
    setBackup(!backup)
    setCode('')
    setError('')
  }

  return (
    <AuthLayout>
      <form onSubmit={submit}>
        <h2 className="mb-1">{t('Logowanie dwuetapowe')}</h2>
        <p className="text-muted mb-4">
          {backup
            ? t('Wpisz jeden z kodów zapasowych zapisanych przy włączaniu logowania dwuetapowego.')
            : t('Otwórz aplikację uwierzytelniającą na telefonie i wpisz 6-cyfrowy kod dla RetinoCare.')}
        </p>
        {error && (
          <div className="alert alert-danger">
            <i className="bi bi-exclamation-circle me-2" />{error}
            {expired && <div className="mt-2"><Link to="/login">{t('Wróć do logowania')}</Link></div>}
          </div>
        )}
        <label className="form-label" htmlFor="mfa-code">{backup ? t('Kod zapasowy') : t('Kod z aplikacji')}</label>
        {backup ? (
          <input id="mfa-code" key="backup" className="form-control mb-4 code-input" autoComplete="off" required autoFocus
            placeholder="ABCDE-FGHJK" maxLength={14} value={code} onChange={(e) => setCode(e.target.value)} />
        ) : (
          <input id="mfa-code" key="totp" className="form-control mb-4 code-input" inputMode="numeric"
            autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus
            placeholder="123 456" value={code} onChange={(e) => setCode(e.target.value)} />
        )}
        <button className="btn btn-primary w-100 py-2" disabled={sending || expired}>
          {sending ? t('Sprawdzanie…') : t('Zaloguj')}
        </button>
        <button type="button" className="btn btn-link w-100 mt-2" onClick={switchMode}>
          {backup ? t('Użyj kodu z aplikacji') : t('Nie masz telefonu? Użyj kodu zapasowego')}
        </button>
        <p className="mt-3 text-center small text-muted">
          {t('Nie masz telefonu ani kodów zapasowych? Skontaktuj się z administratorem - może wyłączyć logowanie dwuetapowe na Twoim koncie.')}
        </p>
      </form>
    </AuthLayout>
  )
}
