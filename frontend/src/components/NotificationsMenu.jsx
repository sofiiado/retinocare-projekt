import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { useClickOutside } from '../hooks/useClickOutside'
import { noteIcon, noteText, noteTime } from '../utils/lumi'
import { t } from '../i18n'
import LumiMascot from './LumiMascot'

const REFRESH_MS = 30000

const storageKey = (userId) => `rc-seen-notifications:${userId}`

function readSeen(userId) {
  try {
    return new Set(JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]'))
  } catch {
    return new Set()
  }
}

export default function NotificationsMenu({ userId }) {
  const [notes, setNotes] = useState([])
  const [seen, setSeen] = useState(() => readSeen(userId))
  const [open, setOpen] = useState(false)
  const [shownUnseen, setShownUnseen] = useState(new Set())
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, open, close)

  useEffect(() => {
    const load = () => api.get('/notifications').then((r) => setNotes(r.data)).catch(() => {})
    load()
    const timer = setInterval(load, REFRESH_MS)
    window.addEventListener('rc:refresh-badges', load)
    return () => {
      clearInterval(timer)
      window.removeEventListener('rc:refresh-badges', load)
    }
  }, [])

  const unseen = notes.filter((n) => !seen.has(n.key))

  function toggle() {
    if (!open) {
      setShownUnseen(new Set(unseen.map((n) => n.key)))
      const next = new Set(notes.map((n) => n.key))
      setSeen(next)
      try { localStorage.setItem(storageKey(userId), JSON.stringify([...next])) } catch {}
    }
    setOpen(!open)
  }

  return (
    <div className="rc-pop-anchor" ref={ref}>
      <button className="rc-icon-btn" onClick={toggle} aria-expanded={open} aria-haspopup="true"
        aria-label={unseen.length ? t('Powiadomienia ({count} nowych)', { count: unseen.length }) : t('Powiadomienia')}
        title={t('Powiadomienia')}>
        <i className={`bi bi-bell${unseen.length ? '-fill' : ''}`} />
        {unseen.length > 0 && <span className="rc-dot">{unseen.length > 9 ? '9+' : unseen.length}</span>}
      </button>
      {open && (
        <div className="rc-pop" role="dialog" aria-label={t('Powiadomienia')}>
          <div className="rc-pop-title">
            <span>{t('Powiadomienia')}</span>
            {notes.length > 0 && <span className="badge rounded-pill text-bg-light">{notes.length}</span>}
          </div>
          {notes.length === 0 ? (
            <div className="text-center py-3">
              <LumiMascot size={64} mood="calm" />
              <div className="fw-bold mt-2">{t('Wszystko przeczytane')}</div>
              <div className="small text-muted">{t('Gdy coś będzie wymagało Twojej uwagi, zobaczysz to tutaj.')}</div>
            </div>
          ) : (
            <div className="rc-notes">
              {notes.map((n) => (
                <Link key={n.key} to={n.link} className={`rc-note ${shownUnseen.has(n.key) ? 'unseen' : ''}`} onClick={close}>
                  <span className={`rc-note-icon level-${n.level}`}><i className={`bi bi-${noteIcon(n.kind)}`} /></span>
                  <span>
                    <span className="rc-note-text d-block">{noteText(n)}</span>
                    <span className="rc-note-time d-block">{noteTime(n)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
