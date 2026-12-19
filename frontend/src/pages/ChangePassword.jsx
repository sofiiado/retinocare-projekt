import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/AuthLayout'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function ChangePassword() {
  const { user, loginWithToken, logout } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ current: '', next: '', repeat: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const mismatch = form.repeat !== '' && form.next !== form.repeat

  if (!user) return <Navigate to="/login" replace />
  if (!user.must_change_password) return <Navigate to="/" replace />

  async function submit(e) {
    e.preventDefault()
    if (mismatch) return
    setError('')
    setSaving(true)
    try {
      const res = await api.post('/auth/change-password', { current_password: form.current, new_password: form.next })
      await loginWithToken(res.data.access_token)
      navigate('/')
    } catch (err) {
      setError(apiError(err, t('Nie udało się zmienić hasła')))
      setSaving(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={submit}>
        <h2 className="mb-1">{t('Ustaw własne hasło')}</h2>
        <p className="text-muted mb-4">
          {t('Witaj, {name}! Logujesz się hasłem tymczasowym od administratora. Zanim zaczniesz, ustaw własne hasło.', { name: user.first_name })}
        </p>
        {error && <div className="alert alert-danger"><i className="bi bi-exclamation-circle me-2" />{error}</div>}
        <label className="form-label">{t('Hasło tymczasowe')}</label>
        <input className="form-control mb-3" type="password" autoComplete="current-password" required
          value={form.current} onChange={set('current')} />
        <label className="form-label">{t('Nowe hasło (min. 8 znaków)')}</label>
        <input className="form-control mb-3" type="password" autoComplete="new-password" minLength={8} required
          value={form.next} onChange={set('next')} />
        <label className="form-label">{t('Powtórz nowe hasło')}</label>
        <input className={`form-control ${mismatch ? 'is-invalid' : ''}`} type="password" autoComplete="new-password"
          required value={form.repeat} onChange={set('repeat')} />
        <div className="invalid-feedback">{t('Hasła nie są takie same.')}</div>
        <button className="btn btn-primary w-100 py-2 mt-4" disabled={saving || mismatch}>
          {saving ? t('Zapisywanie…') : t('Ustaw hasło i przejdź dalej')}
        </button>
        <button type="button" className="btn btn-link w-100 mt-2 text-muted" onClick={logout}>{t('Wyloguj')}</button>
      </form>
    </AuthLayout>
  )
}
