import EmptyState from './EmptyState'
import { formatDate } from '../utils/dates'
import { moodBadge } from '../utils/mood'
import { t } from '../i18n'


export default function MoodHistory({ checks, limit = 8 }) {
  if (checks.length === 0) {
    return <EmptyState icon="emoji-smile" title={t('Brak ankiet')}>{t('Wyniki cotygodniowych ankiet pojawią się tutaj.')}</EmptyState>
  }
  const recent = [...checks].reverse().slice(0, limit)
  return (
    <>
      <div className="mood-bars mb-3" aria-hidden="true">
        {checks.slice(-12).map((c) => (
          <div key={c.id} className="mood-bar" title={`${formatDate(c.check_date)}: ${c.score}/6`}>
            <span className={moodBadge(c.score)} style={{ height: `${Math.max(8, (c.score / 6) * 100)}%` }} />
          </div>
        ))}
      </div>
      <ul className="list-unstyled mb-0">
        {recent.map((c) => (
          <li key={c.id} className="d-flex justify-content-between py-1 border-bottom">
            <span>{formatDate(c.check_date)}</span>
            <span className={`badge rounded-pill ${moodBadge(c.score)}`}>{c.score} / 6</span>
          </li>
        ))}
      </ul>
    </>
  )
}
