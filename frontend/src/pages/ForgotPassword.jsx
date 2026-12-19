import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import AuthLayout from '../components/AuthLayout'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <AuthLayout>
        <div className="text-center">
          <i className="bi bi-envelope-check display-4 text-primary" />
          <h2 className="mt-3 mb-2">{t('Sprawdź skrzynkę')}</h2>
          <p className="text-muted">
            {t('Jeśli konto z adresem {email} istnieje, wysłaliśmy na nie link do ustawienia nowego hasła. Link jest ważny 60 minut.', { email })}
          </p>
          <p className="small text-muted">{t('Nie widzisz wiadomości? Sprawdź folder spam.')}</p>
          <p className="mt-4"><Link to="/login">{t('Wróć do logowania')}</Link></p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit}>
        <h2 className="mb-1">{t('Nie pamiętasz hasła?')}</h2>
        <p className="text-muted mb-4">{t('Podaj adres e-mail konta, a wyślemy link do ustawienia nowego hasła.')}</p>
        {error && <div className="alert alert-danger"><i className="bi bi-exclamation-circle me-2" />{error}</div>}
        <label className="form-label">{t('E-mail')}</label>
        <input className="form-control mb-4" type="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} required />
        <button className="btn btn-primary w-100 py-2" disabled={sending}>
          {sending ? t('Wysyłanie…') : t('Wyślij link')}
        </button>
        <p className="mt-4 text-center text-muted"><Link to="/login">{t('Wróć do logowania')}</Link></p>
      </form>
    </AuthLayout>
  )
}
