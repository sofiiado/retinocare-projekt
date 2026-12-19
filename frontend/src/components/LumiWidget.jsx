import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import LumiChatBox from './LumiChatBox'
import LumiMascot from './LumiMascot'
import { t } from '../i18n'

export default function LumiWidget() {
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const { pathname } = useLocation()
  const panelRef = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const show = () => { setStarted(true); setOpen(true) }
    window.addEventListener('rc:open-lumi', show)
    return () => window.removeEventListener('rc:open-lumi', show)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    panelRef.current?.querySelector('input')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  if (pathname === '/lumi') return null

  return (
    <>
      {started && (
        <section ref={panelRef} className={`lumi-widget ${open ? 'open' : ''}`} role="dialog"
          aria-label={t('Czat z Lumi')} aria-hidden={!open}>
          <header className="lumi-widget-head">
            <LumiMascot size={42} mood="wink" />
            <div className="flex-grow-1">
              <div className="fw-bold">Lumi</div>
              <div className="small lumi-widget-sub">{t('Twój pomocnik w RetinoCare')}</div>
            </div>
            <button className="rc-collapse lumi-close" onClick={close} aria-label={t('Zamknij')} title={t('Zamknij')}>
              <i className="bi bi-x-lg" />
            </button>
          </header>
          <LumiChatBox onNavigate={close} />
        </section>
      )}
      <button className={`lumi-fab ${open ? 'open' : ''}`} aria-expanded={open}
        aria-label={open ? t('Zamknij czat z Lumi') : t('Zapytaj Lumi')} title={open ? t('Zamknij') : t('Zapytaj Lumi')}
        onClick={() => { setStarted(true); setOpen(!open) }}>
        {open ? <i className="bi bi-chevron-down" /> : <LumiMascot size={44} />}
      </button>
    </>
  )
}
