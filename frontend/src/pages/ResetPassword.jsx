import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import AuthLayout from '../components/AuthLayout'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const notify = useToast()
  const [form, setForm] = useState({ next: '', repeat: '' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const mismatch = form.repeat !== '' && form.next !== form.repeat

  async function handleSubmit(e) {
    e.preventDefault()
    if (mismatch) return
    setError('')
    setSending(true)
    try {
      const res = await api.post('/auth/reset-password', { token, new_password: form.next })
      notify(ts(res.data.detail))
      navigate('/login')
    } catch (err) {
      setError(apiError(err, t('Nie udało się zmienić hasła')))
      setSending(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit}>
        <h2 className="mb-1">{t('Ustaw nowe hasło')}</h2>
        <p className="text-muted mb-4">{t('Po zmianie hasła wszystkie dotychczasowe sesje zostaną wylogowane.')}</p>
        {!token && <div className="alert alert-danger">{t('W adresie brakuje tokenu z e-maila.')}</div>}
        {error && (
          <div className="alert alert-danger">
            <i className="bi bi-exclamation-circle me-2" />{error}
            <div className="mt-2"><Link to="/forgot-password">{t('Wyślij nowy link')}</Link></div>
          </div>
        )}
        <label className="form-label">{t('Nowe hasło (min. 8 znaków)')}</label>
        <input className="form-control mb-3" type="password" autoComplete="new-password" minLength={8} required
          value={form.next} onChange={set('next')} />
        <label className="form-label">{t('Powtórz nowe hasło')}</label>
        <input className={`form-control ${mismatch ? 'is-invalid' : ''}`} type="password" autoComplete="new-password"
          required value={form.repeat} onChange={set('repeat')} />
        <div className="invalid-feedback">{t('Hasła nie są takie same.')}</div>
        <button className="btn btn-primary w-100 py-2 mt-4" disabled={sending || mismatch || !token}>
          {sending ? t('Zapisywanie…') : t('Zmień hasło')}
        </button>
      </form>
    </AuthLayout>
  )
}
