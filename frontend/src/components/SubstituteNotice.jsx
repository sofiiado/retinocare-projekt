import { useEffect, useState } from 'react'
import api from '../api/client'
import { formatDate } from '../utils/dates'
import { t } from '../i18n'

export default function SubstituteNotice({ className = 'mb-4' }) {
  const [items, setItems] = useState([])

  useEffect(() => {
    api.get('/substitutions/current').then((r) => setItems(r.data)).catch(() => {})
  }, [])

  return items.map((s) => (
    <div key={s.doctor_name} className={`alert alert-info d-flex align-items-center gap-2 ${className}`}>
      <i className="bi bi-arrow-left-right" />
      <div>
        {t('Do {date} Twój lekarz prowadzący - {doctor} - jest nieobecny(-a). Leczenie prowadzi {substitute}, a wiadomości trafiają także do niego / niej.', {
          date: formatDate(s.end_date), doctor: s.doctor_name, substitute: s.substitute_name,
        })}
      </div>
    </div>
  ))
}
