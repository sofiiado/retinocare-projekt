import { useEffect, useState } from 'react'
import { t } from '../i18n'

let deferredPrompt = null
const listeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event
    listeners.forEach((fn) => fn())
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    listeners.forEach((fn) => fn())
  })
}

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)

export default function InstallApp({ className = 'btn btn-outline-light btn-sm w-100' }) {
  const [canInstall, setCanInstall] = useState(Boolean(deferredPrompt))
  const [showIosHelp, setShowIosHelp] = useState(false)

  useEffect(() => {
    const update = () => setCanInstall(Boolean(deferredPrompt))
    listeners.add(update)
    return () => listeners.delete(update)
  }, [])

  if (isStandalone()) return null

  if (canInstall) {
    return (
      <button type="button" className={className} onClick={async () => {
        deferredPrompt.prompt()
        await deferredPrompt.userChoice
        deferredPrompt = null
        setCanInstall(false)
      }}>
        <i className="bi bi-phone me-1" />{t('Zainstaluj aplikację')}
      </button>
    )
  }

  if (isIos()) {
    return (
      <div>
        <button type="button" className={className} onClick={() => setShowIosHelp(!showIosHelp)}>
          <i className="bi bi-phone me-1" />{t('Dodaj do ekranu początkowego')}
        </button>
        {showIosHelp && (
          <div className="install-help">
            {t('W Safari dotknij')} <i className="bi bi-box-arrow-up" /> <strong>{t('Udostępnij')}</strong>,
            {' '}{t('a potem')} <strong>{t('Do ekranu początkowego')}</strong>.
          </div>
        )}
      </div>
    )
  }
  return null
}
