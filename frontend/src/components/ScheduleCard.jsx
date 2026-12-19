import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { daysBetween, formatDate, today } from '../utils/dates'
import { t, tn, ts } from '../i18n'

const ITEM = {
  mood: { icon: 'chat-heart', link: '/patient/mood' },
  pregnancy: { icon: 'shield-plus', link: '/patient/pregnancy' },
  labs: { icon: 'droplet-half', link: '/patient/labs' },
  visit: { icon: 'calendar-event' },
}

function dueLabel(due) {
  const days = daysBetween(today(), due)
  if (days < 0) {
    return { text: tn(-days, { one: 'zaległe od {n} dnia', few: 'zaległe od {n} dni', many: 'zaległe od {n} dni' }), cls: 'text-danger fw-semibold' }
  }
  if (days === 0) return { text: t('dzisiaj'), cls: 'text-primary fw-semibold' }
  if (days === 1) return { text: t('jutro'), cls: 'text-muted' }
  return { text: t('za {days} ({date})', { days: tn(days, { one: '{n} dzień', few: '{n} dni', many: '{n} dni' }), date: formatDate(due) }), cls: 'text-muted' }
}

export default function ScheduleCard({ treatmentId, patientView = true }) {
  const [items, setItems] = useState([])

  useEffect(() => {
    api.get(`/treatments/${treatmentId}/schedule`).then((r) => setItems(r.data)).catch(() => {})
  }, [treatmentId])

  if (items.length === 0) return null
  return (
    <div className="rc-card">
      <div className="rc-card-title"><i className="bi bi-list-check" />{patientView ? t('Do zrobienia') : t('Terminy kontroli')}</div>
      <div className="d-flex flex-column gap-2">
        {items.map((item) => {
          const due = dueLabel(item.due_date)
          const meta = ITEM[item.key] ?? { icon: 'circle' }
          const body = (
            <>
              <div className={`stat-icon ${item.overdue ? 'tone-danger' : ''}`}><i className={`bi bi-${meta.icon}`} /></div>
              <div className="flex-grow-1">
                <div className="fw-semibold">{ts(item.title)}</div>
                {item.details && <div className="small text-muted">{ts(item.details)}</div>}
              </div>
              <div className={`small text-end ${due.cls}`}>{due.text}</div>
            </>
          )
          return patientView && meta.link ? (
            <Link key={item.key} to={meta.link} className="todo-row">{body}</Link>
          ) : (
            <div key={item.key} className="todo-row">{body}</div>
          )
        })}
      </div>
    </div>
  )
}
