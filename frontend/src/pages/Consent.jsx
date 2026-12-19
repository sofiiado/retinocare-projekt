import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function Consent() {
  const { user, loginWithToken, logout } = useAuth()
  const navigate = useNavigate()
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user) return <Navigate to="/login" replace />
  if (user.privacy_accepted_at) return <Navigate to="/" replace />

  async function accept() {
    setSaving(true)
    try {
      await api.post('/auth/accept-privacy')
      await loginWithToken(localStorage.getItem('token'))
      navigate('/')
    } catch (err) {
      setError(apiError(err))
      setSaving(false)
    }
  }

  return (
    <AuthLayout>
      <h2 className="mb-1">{t('Ochrona Twoich danych')}</h2>
      <p className="text-muted">
        {t('Witaj, {name}! RetinoCare przetwarza dane o zdrowiu, więc przed rozpoczęciem potrzebujemy Twojej zgody.', { name: user.first_name })}
      </p>
      <ul className="small text-muted ps-3">
        <li>{t('Twoje dane medyczne widzi tylko Twój lekarz prowadzący.')}</li>
        <li>{t('W każdej chwili możesz pobrać swoje dane albo poprosić o usunięcie konta („Moje konto”).')}</li>
      </ul>
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="form-check mb-3">
        <input className="form-check-input" type="checkbox" id="consent" checked={checked}
          onChange={(e) => setChecked(e.target.checked)} />
        <label className="form-check-label small" htmlFor="consent">
          {t('Zapoznałam(-em) się z')} <Link to="/privacy" target="_blank">{t('polityką prywatności')}</Link>{' '}
          {t('i wyrażam zgodę na przetwarzanie moich danych, w tym danych o zdrowiu, w celu prowadzenia leczenia.')}
        </label>
      </div>
      <button className="btn btn-primary w-100 py-2" disabled={!checked || saving} onClick={accept}>
        {saving ? t('Zapisywanie…') : t('Akceptuję i przechodzę dalej')}
      </button>
      <button type="button" className="btn btn-link w-100 mt-2 text-muted" onClick={logout}>{t('Wyloguj')}</button>
    </AuthLayout>
  )
}
