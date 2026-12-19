import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import AuthLayout from '../components/AuthLayout'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [result, setResult] = useState(token ? null : { ok: false, text: t('W adresie brakuje tokenu z e-maila.') })

  useEffect(() => {
    if (!token) return
    api.post('/auth/verify-email', { token })
      .then((r) => setResult({ ok: true, text: ts(r.data.detail) }))
      .catch((err) => setResult({ ok: false, text: apiError(err) }))
  }, [token])

  return (
    <AuthLayout>
      {result === null ? (
        <p className="text-muted">{t('Sprawdzanie linku…')}</p>
      ) : (
        <div className="text-center">
          <i className={`bi bi-${result.ok ? 'patch-check' : 'x-octagon'} display-4 ${result.ok ? 'text-success' : 'text-danger'}`} />
          <h2 className="mt-3 mb-2">{result.ok ? t('Adres potwierdzony') : t('Nie udało się potwierdzić')}</h2>
          <p className="text-muted mb-4">{result.text}</p>
          <Link to="/login" className="btn btn-primary">{t('Przejdź do logowania')}</Link>
        </div>
      )}
    </AuthLayout>
  )
}
