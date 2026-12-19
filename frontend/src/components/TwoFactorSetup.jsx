import { useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { apiError } from '../utils/errors'
import BackupCodes from './BackupCodes'
import { t } from '../i18n'

export default function TwoFactorSetup({ onEnabled, onDone, onCancel }) {
  const { loginWithToken } = useAuth()
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showSecret, setShowSecret] = useState(false)

  async function start() {
    setError('')
    setBusy(true)
    try {
      setSetup((await api.post('/auth/2fa/setup')).data)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  async function confirm(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await api.post('/auth/2fa/enable', { code })
      setCodes(res.data.backup_codes)
      onEnabled?.()
      await loginWithToken(res.data.access_token)
    } catch (err) {
      setError(apiError(err))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  if (codes) return <BackupCodes codes={codes} onDone={onDone} />

  if (!setup) {
    return (
      <div>
        <ol className="small text-muted ps-3 mb-3">
          <li>{t('Zainstaluj na telefonie aplikację Google Authenticator lub Microsoft Authenticator.')}</li>
          <li>{t('Zeskanuj w niej kod QR, który za chwilę się pojawi.')}</li>
          <li>{t('Wpisz 6-cyfrowy kod z aplikacji, żeby potwierdzić.')}</li>
        </ol>
        {error && <div className="alert alert-danger small">{error}</div>}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>
            <i className="bi bi-qr-code me-1" />{busy ? t('Przygotowywanie…') : t('Pokaż kod QR')}
          </button>
          {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>{t('Anuluj')}</button>}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={confirm}>
      <div className="totp-setup mb-3">
        <img src={setup.qr_svg} alt={t('Kod QR do zeskanowania w aplikacji uwierzytelniającej')} className="totp-qr" />
        <div className="small text-muted">
          {t('Zeskanuj kod aparatem w aplikacji (przycisk „+” -> „Zeskanuj kod QR”).')}
          <div className="mt-2">
            {showSecret ? (
              <>{t('Klucz do wpisania ręcznie:')}<div className="totp-secret">{setup.secret.match(/.{1,4}/g).join(' ')}</div></>
            ) : (
              <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setShowSecret(true)}>
                {t('Nie możesz zeskanować? Pokaż klucz')}
              </button>
            )}
          </div>
        </div>
      </div>
      {error && <div className="alert alert-danger small">{error}</div>}
      <label className="form-label" htmlFor="totp-code">{t('Kod z aplikacji')}</label>
      <div className="d-flex flex-wrap gap-2">
        <input id="totp-code" className="form-control code-input" inputMode="numeric" autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}" maxLength={7} placeholder="123 456" required autoFocus
          value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}>{busy ? t('Sprawdzanie…') : t('Włącz')}</button>
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>{t('Anuluj')}</button>}
      </div>
    </form>
  )
}
