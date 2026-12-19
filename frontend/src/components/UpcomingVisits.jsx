import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { formatVisitTime, isPast } from '../utils/visits'
import { t } from '../i18n'

export default function UpcomingVisits() {
  const [visits, setVisits] = useState(null)

  useEffect(() => {
    api.get('/visits/upcoming').then((r) => setVisits(r.data)).catch(() => setVisits([]))
  }, [])

  if (!visits || visits.length === 0) return null
  return (
    <div className="rc-card">
      <div className="rc-card-title"><i className="bi bi-calendar-event" />{t('Najbliższe wizyty')}</div>
      <div className="d-flex flex-column gap-1">
        {visits.slice(0, 6).map((v) => (
          <Link key={v.id} to={`/doctor/treatments/${v.treatment_id}`} className="todo-row">
            <div className="flex-grow-1">
              <div className="fw-semibold">{v.patient_name}</div>
              <div className="small text-muted">{formatVisitTime(v.scheduled_at)}</div>
            </div>
            {isPast(v.scheduled_at) && <span className="badge rounded-pill text-bg-warning">{t('do uzupełnienia')}</span>}
          </Link>
        ))}
      </div>
    </div>
  )
}
