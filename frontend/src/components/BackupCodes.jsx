import { useState } from 'react'
import { useToast } from '../hooks/useToast'
import { saveFile } from '../utils/download'
import { t } from '../i18n'

export default function BackupCodes({ codes, onDone }) {
  const notify = useToast()
  const [saved, setSaved] = useState(false)
  const asText = `${t('RetinoCare - kody zapasowe do logowania dwuetapowego')}\n` +
    `${t('Każdy kod działa tylko raz. Przechowuj je w bezpiecznym miejscu.')}\n\n${codes.join('\n')}\n`

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      notify(t('Skopiowano kody do schowka'))
    } catch {
      notify(t('Nie udało się skopiować - zaznacz kody i skopiuj ręcznie'), 'danger')
    }
  }

  const download = () => saveFile(new Blob([asText], { type: 'text/plain' }), 'retinocare-kody-zapasowe.txt')

  return (
    <div>
      <div className="alert alert-warning small mb-3">
        <i className="bi bi-exclamation-triangle me-2" />
        {t('Zapisz te kody teraz - później nie będzie można ich zobaczyć. Każdy działa tylko raz i pozwala zalogować się bez telefonu (np. po jego zgubieniu).')}
      </div>
      <div className="backup-codes mb-3">
        {codes.map((code) => <code key={code}>{code}</code>)}
      </div>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={copy}>
          <i className="bi bi-clipboard me-1" />{t('Kopiuj')}
        </button>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={download}>
          <i className="bi bi-download me-1" />{t('Pobierz plik .txt')}
        </button>
      </div>
      <div className="form-check mb-3">
        <input className="form-check-input" type="checkbox" id="codes-saved" checked={saved}
          onChange={(e) => setSaved(e.target.checked)} />
        <label className="form-check-label small" htmlFor="codes-saved">{t('Zapisałam(-em) kody w bezpiecznym miejscu')}</label>
      </div>
      <button type="button" className="btn btn-primary" disabled={!saved} onClick={onDone}>{t('Gotowe')}</button>
    </div>
  )
}
