import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import AuthLayout from '../components/AuthLayout'
import ResendVerification from '../components/ResendVerification'
import GoogleButton from '../components/GoogleButton'
import { isValidPwz } from '../utils/pwz'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function Register() {
  const [params] = useSearchParams()
  const [registered, setRegistered] = useState(false)
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', password: '', invite_code: params.get('code') ?? '',
    role: params.get('role') === 'doctor' ? 'doctor' : 'patient', license_number: '', accept_privacy: false,
  })
  const isDoctor = form.role === 'doctor'
  const badPwz = isDoctor && form.license_number.length === 7 && !isValidPwz(form.license_number)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    if (isDoctor && !isValidPwz(form.license_number)) {
      setError(t('Nieprawidłowy numer prawa wykonywania zawodu - sprawdź, czy nie ma literówki'))
      return
    }
    setError('')
    setSending(true)
    try {
      await api.post('/auth/register', {
        ...form,
        invite_code: isDoctor ? null : form.invite_code.trim() || null,
        license_number: isDoctor ? form.license_number.trim() : null,
      })
      setRegistered(true)
    } catch (err) {
      const status = err.response?.status
      if (status === 409) setError(t('Ten e-mail jest już zajęty'))
      else if (status === 400 || status === 429 || (status === 422 && isDoctor)) setError(apiError(err))
      else setError(t('Sprawdź poprawność danych (hasło min. 8 znaków)'))
      setSending(false)
    }
  }

  if (registered) {
    return (
      <AuthLayout>
        <div className="text-center">
          <i className="bi bi-envelope-check display-4 text-primary" />
          <h2 className="mt-3 mb-2">{t('Sprawdź skrzynkę')}</h2>
          <p className="text-muted">
            {t('Wysłaliśmy link potwierdzający na adres {email}.', { email: form.email })}{' '}
            {isDoctor
              ? t('Kliknij go, a potem administrator sprawdzi Twój numer prawa wykonywania zawodu i zatwierdzi konto - dostaniesz wtedy e-mail.')
              : t('Kliknij go, aby aktywować konto, a potem się zaloguj.')}
          </p>
          <p className="small text-muted mb-3">{t('Nie widzisz wiadomości? Sprawdź folder spam.')}</p>
          <ResendVerification email={form.email} />
          <p className="mt-4"><Link to="/login">{t('Przejdź do logowania')}</Link></p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit}>
        <h2 className="mb-1">{t('Załóż konto')}</h2>
        <p className="text-muted mb-3">
          {isDoctor
            ? t('Konto lekarza zostanie aktywowane po zatwierdzeniu przez administratora.')
            : t('Lekarz przypisze Ci plan leczenia po rejestracji.')}
        </p>
        <div className="btn-group w-100 mb-4" role="group" aria-label={t('Rodzaj konta')}>
          {[['patient', 'person', 'Jestem pacjentem'], ['doctor', 'heart-pulse', 'Jestem lekarzem']].map(([value, icon, label]) => (
            <button key={value} type="button" onClick={() => setForm({ ...form, role: value })}
              className={`btn ${form.role === value ? 'btn-primary' : 'btn-outline-primary'}`}>
              <i className={`bi bi-${icon} me-1`} />{t(label)}
            </button>
          ))}
        </div>
        {error && <div className="alert alert-danger"><i className="bi bi-exclamation-circle me-2" />{error}</div>}
        <div className="row g-3 mb-3">
          <div className="col-6">
            <label className="form-label">{t('Imię')}</label>
            <input className="form-control" value={form.first_name} onChange={set('first_name')} required />
          </div>
          <div className="col-6">
            <label className="form-label">{t('Nazwisko')}</label>
            <input className="form-control" value={form.last_name} onChange={set('last_name')} required />
          </div>
        </div>
        <label className="form-label">{t('E-mail')}</label>
        <input className="form-control mb-3" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
        <label className="form-label">{t('Hasło (min. 8 znaków)')}</label>
        <input className="form-control mb-3" type="password" autoComplete="new-password" minLength={8}
          value={form.password} onChange={set('password')} required />
        {isDoctor ? (
          <>
            <label className="form-label">{t('Numer prawa wykonywania zawodu (PWZ)')}</label>
            <input className={`form-control mb-1 ${badPwz ? 'is-invalid' : ''}`} inputMode="numeric" pattern="[0-9]{7}"
              maxLength={7} required placeholder={t('7 cyfr')} value={form.license_number}
              onChange={(e) => setForm({ ...form, license_number: e.target.value.replace(/\D/g, '') })} />
            {badPwz && <div className="invalid-feedback">{t('Nieprawidłowy numer - sprawdź, czy nie ma literówki.')}</div>}
            <div className="form-text mb-4">{t('Administrator sprawdzi numer w rejestrze lekarzy przed aktywacją konta.')}</div>
          </>
        ) : (
          <>
            <label className="form-label">{t('Kod zaproszenia od lekarza')} <span className="text-muted fw-normal">{t('(opcjonalnie)')}</span></label>
            <input className="form-control mb-1 text-uppercase" placeholder={t('np. ABCD-EFGH')} maxLength={20} autoComplete="off"
              spellCheck={false} value={form.invite_code} onChange={set('invite_code')} />
            <div className="form-text mb-4">{t('Kod możesz też wpisać później w „Moim koncie”.')}</div>
          </>
        )}
        <div className="form-check mb-3">
          <input className="form-check-input" type="checkbox" id="accept-privacy" required checked={form.accept_privacy}
            onChange={(e) => setForm({ ...form, accept_privacy: e.target.checked })} />
          <label className="form-check-label small" htmlFor="accept-privacy">
            {t('Zapoznałam(-em) się z')} <Link to="/privacy" target="_blank">{t('polityką prywatności')}</Link>{' '}
            {t('i wyrażam zgodę na przetwarzanie moich danych, w tym danych o zdrowiu, w celu prowadzenia leczenia.')}
          </label>
        </div>
        <button className="btn btn-primary w-100 py-2" disabled={sending}>
          {sending ? t('Zakładanie konta…') : t('Załóż konto')}
        </button>
        {!isDoctor && <GoogleButton text="signup_with" />}
        <p className="mt-4 text-center text-muted">{t('Masz już konto?')} <Link to="/login">{t('Zaloguj się')}</Link></p>
      </form>
    </AuthLayout>
  )
}
