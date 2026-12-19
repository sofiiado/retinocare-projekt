import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import { useClickOutside } from '../hooks/useClickOutside'
import { apiError } from '../utils/errors'
import { t } from '../i18n'
import { openLumi } from '../utils/lumi'

const ROLE_LABEL = { patient: 'Pacjent', doctor: 'Lekarz', admin: 'Administrator' }
const THEMES = [
  { value: 'light', label: 'Jasny', icon: 'sun' },
  { value: 'dark', label: 'Ciemny', icon: 'moon-stars' },
  { value: 'system', label: 'System', icon: 'circle-half' },
]
const LANGS = [{ code: 'pl', label: 'PL' }, { code: 'en', label: 'EN' }, { code: 'uk', label: 'UK' }]

const initialsOf = (user) => `${user.first_name[0] ?? ''}${user.last_name[0] ?? ''}`.toUpperCase()

export default function ProfileMenu() {
  const { user, logout, updateUser } = useAuth()
  const { preference, setPreference } = useTheme()
  const { language, setLanguage } = useLanguage()
  const notify = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, open, close)

  async function toggleReminders(e) {
    const value = e.target.checked
    updateUser({ email_reminders: value })
    try {
      await api.patch('/auth/preferences', { email_reminders: value })
    } catch (err) {
      updateUser({ email_reminders: !value })
      notify(apiError(err), 'danger')
    }
  }

  const name = `${user.role === 'doctor' ? 'dr ' : ''}${user.first_name} ${user.last_name}`

  return (
    <div className="rc-pop-anchor" ref={ref}>
      <button className="rc-avatar-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="true"
        aria-label={t('Profil i ustawienia')} title={t('Profil i ustawienia')}>
        <span className="rc-avatar">{initialsOf(user)}</span>
      </button>
      {open && (
        <div className="rc-pop" role="dialog" aria-label={t('Profil i ustawienia')}>
          <div className="rc-profile-head">
            <span className="rc-avatar">{initialsOf(user)}</span>
            <div className="min-w-0">
              <div className="rc-profile-name">{name}</div>
              <div className="rc-profile-meta">{t(ROLE_LABEL[user.role])} · {user.email}</div>
            </div>
          </div>

          <div className="rc-pop-section">{t('Motyw')}</div>
          <div className="rc-segment" role="group" aria-label={t('Motyw')}>
            {THEMES.map((th) => (
              <button key={th.value} className={preference === th.value ? 'active' : ''} aria-pressed={preference === th.value}
                onClick={() => setPreference(th.value)}>
                <i className={`bi bi-${th.icon} me-1`} />{t(th.label)}
              </button>
            ))}
          </div>

          <div className="rc-pop-section">{t('Język')}</div>
          <div className="rc-segment" role="group" aria-label={t('Język')}>
            {LANGS.map((l) => (
              <button key={l.code} className={language === l.code ? 'active' : ''} aria-pressed={language === l.code}
                onClick={() => setLanguage(l.code)}>{l.label}</button>
            ))}
          </div>

          <div className="rc-pop-divider" />
          <label className="rc-pop-row" htmlFor="pop-reminders">
            <i className="bi bi-envelope" />{t('Przypomnienia e-mail')}
            <span className="form-check form-switch">
              <input className="form-check-input" type="checkbox" role="switch" id="pop-reminders"
                checked={user.email_reminders} onChange={toggleReminders} />
            </span>
          </label>
          <Link className="rc-pop-row" to="/account"><i className="bi bi-person-gear" />{t('Moje konto i hasło')}</Link>
          <Link className="rc-pop-row" to="/privacy"><i className="bi bi-shield-lock" />{t('Prywatność i dane')}</Link>
          <button className="rc-pop-row" onClick={() => { setOpen(false); openLumi() }}><i className="bi bi-question-circle" />{t('Pomoc i Lumi')}</button>
          <div className="rc-pop-divider" />
          <button className="rc-pop-row danger" onClick={() => { logout(); navigate('/login') }}>
            <i className="bi bi-box-arrow-right" />{t('Wyloguj')}
          </button>
        </div>
      )}
    </div>
  )
}
