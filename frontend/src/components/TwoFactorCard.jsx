import { useCallback, useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import BackupCodes from './BackupCodes'
import TwoFactorSetup from './TwoFactorSetup'
import { t } from '../i18n'

export default function TwoFactorCard() {
  const { user, loginWithToken } = useAuth()
  const notify = useToast()
  const [status, setStatus] = useState(null)
  const [mode, setMode] = useState(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [newCodes, setNewCodes] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.get('/auth/2fa').then((r) => setStatus(r.data)).catch(() => {}), [])
  useEffect(() => { load() }, [load])

  function close() {
    setMode(null)
    setCode('')
    setPassword('')
    setNewCodes(null)
    load()
  }

  async function regenerate(e) {
    e.preventDefault()
    setBusy(true)
    try {
      setNewCodes((await api.post('/auth/2fa/backup-codes', { code })).data.backup_codes)
    } catch (err) {
      notify(apiError(err), 'danger')
    } finally {
      setBusy(false)
    }
  }

  async function disable(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post('/auth/2fa/disable', { password, code })
      notify(t('Wyłączono logowanie dwuetapowe'))
      close()
      await loginWithToken(localStorage.getItem('token'))
    } catch (err) {
      notify(apiError(err), 'danger')
    } finally {
      setBusy(false)
    }
  }

  if (status === null) return null

  const codeField = (
    <input className="form-control form-control-sm code-input" placeholder={t('Kod z aplikacji lub zapasowy')} required
      autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
  )

  return (
    <div className="rc-card mt-4">
      <div className="rc-card-title"><i className="bi bi-phone" />{t('Logowanie dwuetapowe')}</div>
      {!status.enabled && mode !== 'setup' && (
        <>
          <p className="small text-muted">
            {t('Oprócz hasła przy logowaniu podajesz 6-cyfrowy kod z aplikacji na telefonie. Nawet jeśli ktoś pozna Twoje hasło, bez telefonu nie zaloguje się na konto.')}
            {user.role !== 'patient' && ` ${t('Szczególnie zalecane dla kont z dostępem do danych wielu pacjentów.')}`}
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setMode('setup')}>
            <i className="bi bi-shield-check me-1" />{t('Włącz logowanie dwuetapowe')}
          </button>
        </>
      )}
      {mode === 'setup' && <TwoFactorSetup onDone={close} onCancel={close} />}

      {status.enabled && mode !== 'setup' && (
        <>
          <div className="mb-2">
            <span className="badge rounded-pill text-bg-success"><i className="bi bi-check-lg me-1" />{t('Włączone')}</span>
            <span className={`small ms-2 ${status.backup_codes_left <= 2 ? 'text-danger fw-semibold' : 'text-muted'}`}>
              {t('Pozostałe kody zapasowe: {count}', { count: status.backup_codes_left })}
            </span>
          </div>
          {newCodes ? <BackupCodes codes={newCodes} onDone={close} /> : mode === 'codes' ? (
            <form onSubmit={regenerate} className="d-flex flex-wrap gap-2 mt-3">
              {codeField}
              <button className="btn btn-primary btn-sm" disabled={busy}>{t('Wygeneruj')}</button>
              <button type="button" className="btn btn-light btn-sm" onClick={close}>{t('Anuluj')}</button>
              <div className="form-text w-100">{t('Dotychczasowe kody zapasowe przestaną działać.')}</div>
            </form>
          ) : mode === 'disable' ? (
            <form onSubmit={disable} className="delete-account mt-3">
              <p className="small text-muted mb-2">
                {status.required
                  ? t('Logowanie dwuetapowe jest obowiązkowe dla Twojej roli - po wyłączeniu od razu skonfigurujesz je ponownie (np. na nowym telefonie).')
                  : t('Po wyłączeniu do logowania wystarczy samo hasło.')}
              </p>
              {user.has_password && (
                <input className="form-control form-control-sm mb-2" type="password" placeholder={t('Twoje hasło')} required
                  autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
              <div className="mb-2">{codeField}</div>
              <div className="d-flex gap-2">
                <button className="btn btn-danger btn-sm" disabled={busy}>{t('Wyłącz')}</button>
                <button type="button" className="btn btn-light btn-sm" onClick={close}>{t('Anuluj')}</button>
              </div>
            </form>
          ) : (
            <div className="d-flex flex-wrap gap-2 mt-3">
              <button className="btn btn-outline-primary btn-sm" onClick={() => setMode('codes')}>
                <i className="bi bi-arrow-repeat me-1" />{t('Nowe kody zapasowe')}
              </button>
              <button className="btn btn-link text-danger btn-sm" onClick={() => setMode('disable')}>
                {status.required ? t('Zmień telefon…') : t('Wyłącz…')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
