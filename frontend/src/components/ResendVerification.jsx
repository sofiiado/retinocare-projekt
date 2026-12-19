import { useState } from 'react'
import api from '../api/client'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function ResendVerification({ email }) {
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')

  async function resend() {
    setState('sending')
    setError('')
    try {
      await api.post('/auth/resend-verification', { email })
      setState('sent')
    } catch (err) {
      setError(apiError(err))
      setState('idle')
    }
  }

  if (state === 'sent') {
    return (
      <p className="small text-success mb-0">
        <i className="bi bi-check2 me-1" />{t('Wysłano. Nowy link można wysłać najwcześniej za minutę.')}
      </p>
    )
  }
  return (
    <>
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={resend} disabled={state === 'sending'}>
        <i className="bi bi-envelope-arrow-up me-1" />{state === 'sending' ? t('Wysyłanie…') : t('Wyślij link ponownie')}
      </button>
      {error && <div className="small text-danger mt-2">{error}</div>}
    </>
  )
}
