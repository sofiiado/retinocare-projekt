import { useEffect, useRef, useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import { filenameFrom, saveFile } from '../utils/download'
import { parseLocalDateTime } from '../utils/visits'
import { t } from '../i18n'

const VISIT_MINUTES = 30
const TIMEZONE = 'Europe/Warsaw'

const pad = (n) => String(n).padStart(2, '0')
const stamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`

function googleLink(visit, title) {
  const start = parseLocalDateTime(visit.scheduled_at)
  const end = new Date(start.getTime() + VISIT_MINUTES * 60000)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${stamp(start)}/${stamp(end)}`,
    ctz: TIMEZONE,
    details: `${t('Wizyta kontrolna w leczeniu prowadzonym w RetinoCare.')}\n${window.location.origin}`,
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

export default function AddToCalendar({ visit, title = t('Wizyta kontrolna (RetinoCare)') }) {
  const notify = useToast()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function downloadIcs() {
    setOpen(false)
    try {
      const res = await api.get(`/visits/${visit.id}/calendar.ics`, { responseType: 'blob' })
      saveFile(res.data, filenameFrom(res, 'wizyta.ics'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się pobrać pliku kalendarza')), 'danger')
    }
  }

  return (
    <div className="calendar-menu" ref={box}>
      <button type="button" className="btn btn-sm btn-light" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i className="bi bi-calendar-plus me-1" />{t('Dodaj do kalendarza')}
      </button>
      {open && (
        <div className="calendar-menu-list" role="menu">
          <a role="menuitem" href={googleLink(visit, title)} target="_blank" rel="noopener noreferrer"
            onClick={() => setOpen(false)}>
            <i className="bi bi-google me-2" />Google Calendar
          </a>
          <button type="button" role="menuitem" onClick={downloadIcs}>
            <i className="bi bi-download me-2" />{t('Plik .ics (Outlook, iPhone, inne)')}
          </button>
        </div>
      )}
    </div>
  )
}
