import { Link } from 'react-router-dom'
import EmptyState from './EmptyState'
import { formatShortDate } from '../utils/dates'
import { ALERT_ICON, ALERT_TYPE_LABEL } from '../utils/alerts'
import { t, ts } from '../i18n'

export default function AlertList({ alerts, showPatient = true }) {
  if (alerts.length === 0) {
    return (
      <EmptyState icon="check2-circle" title={t('Wszystko w porządku')}>
        {showPatient
          ? t('Żaden z Twoich pacjentów nie wymaga teraz uwagi.')
          : t('Brak niepokojących wyników, objawów ani przerw w dzienniku.')}
      </EmptyState>
    )
  }
  return (
    <div className="d-flex flex-column gap-2">
      {alerts.map((a, i) => {
        const body = (
          <>
            <div className={`stat-icon tone-${a.level === 'high' ? 'danger' : 'warning'}`}>
              <i className={`bi bi-${ALERT_ICON[a.type]}`} />
            </div>
            <div className="flex-grow-1">
              <div className="small text-muted">
                {t(ALERT_TYPE_LABEL[a.type])} · {formatShortDate(a.date)}
                {a.level === 'high' && <span className="badge text-bg-danger ms-2">{t('pilne')}</span>}
                {!a.read && <span className="badge text-bg-primary ms-2">{t('nowy')}</span>}
              </div>
              {showPatient && <div className="fw-semibold">{a.patient_name}</div>}
              <div className={showPatient ? 'small' : ''}>{ts(a.message)}</div>
            </div>
            {showPatient && <i className="bi bi-chevron-right text-muted" />}
          </>
        )
        return showPatient ? (
          <Link key={i} to={`/doctor/treatments/${a.treatment_id}`}
            className={`alert-row level-${a.level}${a.read ? ' is-read' : ''}`}>{body}</Link>
        ) : (
          <div key={i} className={`alert-row level-${a.level}${a.read ? ' is-read' : ''}`}>{body}</div>
        )
      })}
    </div>
  )
}
