import { useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import PageHeader from '../components/PageHeader'
import { useToast } from '../hooks/useToast'
import JoinDoctor from '../components/JoinDoctor'
import MyData from '../components/MyData'
import TwoFactorCard from '../components/TwoFactorCard'
import LanguageSelect from '../components/LanguageSelect'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const ROLE_LABEL = { patient: 'Pacjent', doctor: 'Lekarz', admin: 'Administrator' }
const THEMES = [
  { value: 'light', label: 'Jasny', icon: 'sun' },
  { value: 'dark', label: 'Ciemny', icon: 'moon-stars' },
  { value: 'system', label: 'Systemowy', icon: 'circle-half' },
]

function AppearanceCard() {
  const { preference, setPreference } = useTheme()
  return (
    <div className="rc-card mt-4">
      <div className="rc-card-title"><i className="bi bi-palette" />{t('Wygląd i język')}</div>
      <div className="btn-group w-100 theme-choice" role="group" aria-label={t('Motyw')}>
        {THEMES.map((item) => (
          <button key={item.value} type="button" aria-pressed={preference === item.value}
            className={`btn btn-sm ${preference === item.value ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setPreference(item.value)}>
            <i className={`bi bi-${item.icon} me-1`} />{t(item.label)}
          </button>
        ))}
      </div>
      <div className="form-text mb-3">{t('„Systemowy” - tryb ciemny włącza się razem z ciemnym motywem telefonu lub komputera.')}</div>
      <LanguageSelect />
    </div>
  )
}
const EMPTY = { current: '', next: '', repeat: '' }

export default function Account() {
  const { user, loginWithToken, updateUser } = useAuth()
  const notify = useToast()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const mismatch = form.repeat !== '' && form.next !== form.repeat
  const [doctors, setDoctors] = useState(null)
  const [reminders, setReminders] = useState(user.email_reminders)

  async function toggleReminders(e) {
    const value = e.target.checked
    setReminders(value)
    try {
      await api.patch('/auth/preferences', { email_reminders: value })
      updateUser({ email_reminders: value })
      notify(value ? t('Włączono przypomnienia e-mail') : t('Wyłączono przypomnienia e-mail'))
    } catch (err) {
      setReminders(!value)
      notify(apiError(err), 'danger')
    }
  }
  const loadDoctors = () => api.get('/my-doctors').then((r) => setDoctors(r.data)).catch(() => setDoctors([]))
  useEffect(() => { if (user.role === 'patient') loadDoctors() }, [user.role])

  async function submit(e) {
    e.preventDefault()
    if (mismatch) return
    setSaving(true)
    try {
      const res = await api.post('/auth/change-password', { current_password: form.current, new_password: form.next })
      await loginWithToken(res.data.access_token)
      setForm(EMPTY)
      notify(user.has_password
        ? t('Zmieniono hasło. Inne zalogowane urządzenia zostały wylogowane.')
        : t('Ustawiono hasło. Możesz teraz logować się także e-mailem i hasłem.'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zmienić hasła')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title={t('Moje konto')} />
      <div className="row g-4">
        <div className="col-lg-5">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-person" />{t('Dane konta')}</div>
            <div className="stat-label">{t('Imię i nazwisko')}</div>
            <div className="fw-semibold mb-3">{user.first_name} {user.last_name}</div>
            <div className="stat-label">{t('E-mail')}</div>
            <div className="fw-semibold mb-3">{user.email}</div>
            <div className="stat-label">{t('Rola')}</div>
            <div className="fw-semibold">{t(ROLE_LABEL[user.role])}</div>
            {user.google_linked && (
              <div className="mt-3 small text-muted"><i className="bi bi-google me-1" />{t('Konto połączone z Google')}</div>
            )}
          </div>
          <AppearanceCard />
          {user.role !== 'admin' && (
            <div className="rc-card mt-4">
              <div className="rc-card-title"><i className="bi bi-envelope" />{t('Przypomnienia e-mail')}</div>
              <div className="form-check form-switch">
                <input className="form-check-input" type="checkbox" role="switch" id="reminders"
                  checked={reminders} onChange={toggleReminders} />
                <label className="form-check-label" htmlFor="reminders">{t('Wysyłaj mi przypomnienia e-mail')}</label>
              </div>
              <div className="form-text">
                {user.role === 'patient'
                  ? t('Raz dziennie, rano: zaległa ankieta nastroju, test ciążowy, badania kontrolne lub niezaznaczona dawka leku.')
                  : t('Raz dziennie, rano: podsumowanie pacjentów z nowymi alertami.')}
                {' '}{t('E-maile są wysyłane po polsku.')}
              </div>
            </div>
          )}
          {user.role === 'patient' && doctors !== null && (
            <div className="rc-card mt-4">
              <div className="rc-card-title"><i className="bi bi-heart-pulse" />{t('Mój lekarz')}</div>
              {doctors.length === 0
                ? <p className="text-muted small">{t('Nie jesteś jeszcze pod opieką żadnego lekarza.')}</p>
                : (
                  <ul className="list-unstyled mb-3">
                    {doctors.map((d) => (
                      <li key={d.id} className="mb-1">
                        <span className="fw-semibold">dr {d.first_name} {d.last_name}</span>
                        <span className="text-muted small ms-2">{d.email}</span>
                      </li>
                    ))}
                  </ul>
                )}
              <JoinDoctor onJoined={loadDoctors} />
            </div>
          )}
          <MyData />
        </div>
        <div className="col-lg-7">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-key" />{user.has_password ? t('Zmiana hasła') : t('Ustaw hasło')}</div>
            <form onSubmit={submit} className="row g-3" style={{ maxWidth: 460 }}>
              {user.has_password ? (
                <div className="col-12">
                  <label className="form-label">{t('Obecne hasło')}</label>
                  <input className="form-control" type="password" autoComplete="current-password" required
                    value={form.current} onChange={set('current')} />
                </div>
              ) : (
                <p className="col-12 small text-muted mb-0">
                  {t('Logujesz się przez Google. Możesz ustawić hasło, aby logować się także e-mailem i hasłem.')}
                </p>
              )}
              <div className="col-12">
                <label className="form-label">{t('Nowe hasło (min. 8 znaków)')}</label>
                <input className="form-control" type="password" autoComplete="new-password" minLength={8} required
                  value={form.next} onChange={set('next')} />
              </div>
              <div className="col-12">
                <label className="form-label">{t('Powtórz nowe hasło')}</label>
                <input className={`form-control ${mismatch ? 'is-invalid' : ''}`} type="password" autoComplete="new-password"
                  required value={form.repeat} onChange={set('repeat')} />
                <div className="invalid-feedback">{t('Hasła nie są takie same.')}</div>
              </div>
              <div className="col-12">
                <button className="btn btn-primary" disabled={saving || mismatch}>
                  <i className="bi bi-check-lg me-1" />{saving ? t('Zapisywanie…') : user.has_password ? t('Zmień hasło') : t('Ustaw hasło')}
                </button>
              </div>
            </form>
          </div>
          <TwoFactorCard />
        </div>
      </div>
    </>
  )
}
