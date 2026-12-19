import { formatDate } from '../utils/dates'
import { treatmentProgress } from '../utils/treatment'
import { t, tn } from '../i18n'

export default function TreatmentProgress({ treatment, compact = false }) {
  const p = treatmentProgress(treatment)
  const finished = treatment.status === 'finished'

  let label
  let detail
  if (finished) {
    label = t('Leczenie zakończone')
    detail = treatment.end_date ? t('koniec: {date}', { date: formatDate(treatment.end_date) }) : null
  } else if (p.notStarted) {
    label = t('Leczenie jeszcze się nie zaczęło')
    detail = t('start: {date}', { date: formatDate(treatment.start_date) })
  } else if (p.total === null) {
    label = t('Dzień {day}', { day: p.day })
    detail = t('brak planowanej daty zakończenia')
  } else if (p.overdue) {
    label = t('Dzień {day} (plan: {total})', { day: p.day, total: p.total })
    detail = t('planowany termin minął')
  } else {
    label = t('Dzień {day} z {total}', { day: p.day, total: p.total })
    detail = p.daysLeft === 0 ? t('ostatni dzień leczenia')
      : tn(p.daysLeft, { one: 'został {n} dzień', few: 'zostały {n} dni', many: 'zostało {n} dni' })
  }

  const percent = finished ? 100 : p.percent

  if (compact) {
    return (
      <div style={{ minWidth: 140 }}>
        <div className="small text-muted mb-1">{label}</div>
        {percent !== null && (
          <div className="progress" style={{ height: 6 }}>
            <div className="progress-bar" style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-baseline flex-wrap gap-2 mb-2">
        <span className="fs-5 fw-bold">{label}</span>
        {detail && <span className="text-muted small">{detail}</span>}
      </div>
      <div className="progress" style={{ height: 12 }} role="progressbar"
        aria-valuenow={Math.round(percent ?? 0)} aria-valuemin="0" aria-valuemax="100">
        <div className={`progress-bar ${p.overdue && !finished ? 'bg-warning' : ''}`}
          style={{ width: `${percent ?? 0}%` }} />
      </div>
      {percent !== null && (
        <div className="d-flex justify-content-between small text-muted mt-1">
          <span>{formatDate(treatment.start_date)}</span>
          <span>{Math.round(percent)}%</span>
          <span>{treatment.end_date ? formatDate(treatment.end_date) : ''}</span>
        </div>
      )}
    </div>
  )
}
