import EmptyState from './EmptyState'
import { formatDate } from '../utils/dates'
import { t } from '../i18n'

export default function PregnancyHistory({ checks, limit = 6 }) {
  if (checks.length === 0) {
    return <EmptyState icon="shield-plus" title={t('Brak potwierdzeń')}>{t('Comiesięczne potwierdzenia pojawią się tutaj.')}</EmptyState>
  }
  return (
    <ul className="list-unstyled mb-0">
      {[...checks].reverse().slice(0, limit).map((c) => (
        <li key={c.id} className="d-flex flex-wrap justify-content-between gap-2 py-2 border-bottom">
          <span>{formatDate(c.check_date)}</span>
          <span className="d-flex gap-1">
            <span className={`badge rounded-pill ${c.test_negative ? 'bg-success-subtle text-success-emphasis' : 'text-bg-danger'}`}>
              {c.test_negative ? t('test ujemny') : t('test DODATNI')}
            </span>
            <span className={`badge rounded-pill ${c.contraception ? 'bg-success-subtle text-success-emphasis' : 'text-bg-danger'}`}>
              {c.contraception ? t('antykoncepcja: tak') : t('antykoncepcja: nie')}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
