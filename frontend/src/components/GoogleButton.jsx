import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { apiError } from '../utils/errors'
import { getLanguage, t } from '../i18n'

const GSI_SRC = 'https://accounts.google.com/gsi/client'

let gsiPromise = null
function loadGsi() {
  gsiPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.onload = () => resolve(window.google)
    script.onerror = () => {
      gsiPromise = null
      reject(new Error(t('Nie udało się załadować logowania Google')))
    }
    document.head.appendChild(script)
  })
  return gsiPromise
}

export default function GoogleButton({ text = 'signin_with' }) {
  const { finishLogin } = useAuth()
  const navigate = useNavigate()
  const box = useRef(null)
  const [clientId, setClientId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/auth/config').then((r) => setClientId(r.data.google_client_id)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!clientId) return
    let cancelled = false
    loadGsi()
      .then((google) => {
        if (cancelled || !box.current) return
        google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            setError('')
            try {
              const res = await api.post('/auth/google', { credential })
              const { mfaToken } = await finishLogin(res.data)
              if (mfaToken) navigate('/login/2fa', { state: { mfaToken } })
              else navigate('/')
            } catch (err) {
              setError(apiError(err, t('Nie udało się zalogować przez Google')))
            }
          },
        })
        google.accounts.id.renderButton(box.current, {
          theme: 'outline', size: 'large', text, shape: 'rectangular', locale: getLanguage(),
          width: Math.min(box.current.offsetWidth || 400, 400),
        })
      })
      .catch((err) => setError(err.message))
    return () => { cancelled = true }
  }, [clientId, finishLogin, navigate, text])

  if (!clientId) return null
  return (
    <>
      <div className="auth-divider"><span>{t('lub')}</span></div>
      <div ref={box} className="google-btn" />
      {error && <div className="small text-danger mt-2">{error}</div>}
    </>
  )
}
