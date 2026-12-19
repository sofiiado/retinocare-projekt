import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import { filenameFrom, saveFile } from '../utils/download'
import { t, ts } from '../i18n'

export default function MyData() {
  const { user, logout } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function exportData() {
    setExporting(true)
    try {
      const res = await api.get('/auth/export', { responseType: 'blob' })
      saveFile(res.data, filenameFrom(res, 'retinocare-moje-dane.json'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się pobrać danych')), 'danger')
    } finally {
      setExporting(false)
    }
  }

  async function deleteAccount(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.post('/auth/delete-account', { password: password || null })
      logout()
      navigate('/')
      notify(ts(res.data.detail))
    } catch (err) {
      notify(apiError(err, t('Nie udało się usunąć konta')), 'danger')
      setBusy(false)
    }
  }

  return (
    <div className="rc-card mt-4">
      <div className="rc-card-title"><i className="bi bi-shield-lock" />{t('Twoje dane')}</div>
      <p className="small text-muted">
        {t('Możesz pobrać kopię wszystkich swoich danych w formacie JSON. Szczegóły w')} <Link to="/privacy">{t('polityce prywatności')}</Link>.
      </p>
      <button className="btn btn-outline-primary btn-sm" onClick={exportData} disabled={exporting}>
        <i className="bi bi-download me-1" />{exporting ? t('Przygotowywanie…') : t('Pobierz moje dane')}
      </button>

      <hr />
      {!deleting ? (
        <button className="btn btn-link text-danger p-0 small" onClick={() => setDeleting(true)}>{t('Usuń konto…')}</button>
      ) : (
        <form onSubmit={deleteAccount} className="delete-account">
          <div className="fw-semibold text-danger mb-1">{t('Usunięcie konta')}</div>
          <p className="small text-muted mb-2">
            {t('Konto bez historii leczenia zostanie usunięte razem z danymi. Jeśli masz historię leczenia, konto zostanie trwale dezaktywowane - dokumentację medyczną przechowujemy przez okres wymagany prawem.')}
          </p>
          {user.has_password && (
            <input className="form-control form-control-sm mb-2" type="password" placeholder={t('Twoje hasło')} required
              autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
          <div className="form-check mb-2">
            <input className="form-check-input" type="checkbox" id="confirm-delete" checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)} />
            <label className="form-check-label small" htmlFor="confirm-delete">{t('Rozumiem, tej operacji nie można cofnąć')}</label>
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-danger btn-sm" disabled={!confirmed || busy}>{t('Usuń konto')}</button>
            <button type="button" className="btn btn-light btn-sm" onClick={() => setDeleting(false)}>{t('Anuluj')}</button>
          </div>
        </form>
      )}
    </div>
  )
}
