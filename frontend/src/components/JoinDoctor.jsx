import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function JoinDoctor({ onJoined }) {
  const notify = useToast()
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSending(true)
    try {
      const res = await api.post('/invites/redeem', { code })
      setCode('')
      notify(t('Dołączono do pacjentów: {name}', { name: `dr ${res.data.first_name} ${res.data.last_name}` }))
      onJoined?.(res.data)
    } catch (err) {
      setError(apiError(err, t('Nie udało się użyć kodu')))
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="form-label">{t('Kod zaproszenia od lekarza')}</label>
      <div className="d-flex gap-2" style={{ maxWidth: 360 }}>
        <input className={`form-control text-uppercase ${error ? 'is-invalid' : ''}`} placeholder={t('np. ABCD-EFGH')}
          value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} maxLength={20}
          autoComplete="off" spellCheck={false} />
        <button className="btn btn-primary text-nowrap" disabled={sending}>
          <i className="bi bi-link-45deg me-1" />{sending ? t('Sprawdzanie…') : t('Dołącz')}
        </button>
      </div>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </form>
  )
}
