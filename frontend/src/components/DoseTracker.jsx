import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { addDays, formatDate, parseDate, today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { adherenceStats, formatNumber, plannedDoseOn } from '../utils/treatment'
import { t, tn, ts } from '../i18n'

const GRID_DAYS = 28
const WEEKDAY = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb']

export default function DoseTracker({ treatment, doses, intakes, onChange, readOnly = false }) {
  const notify = useToast()
  const [busy, setBusy] = useState(null)
  const now = today()
  const editable = !readOnly && treatment.status === 'active'
  const byDate = new Map(intakes.map((i) => [i.intake_date, i]))
  const stats = adherenceStats(treatment, intakes, now)
  const last = treatment.end_date && treatment.end_date < now ? treatment.end_date : now
  const inTreatment = (day) => day >= treatment.start_date && day <= last

  async function save(day, state) {
    setBusy(day)
    try {
      if (state === null) {
        await api.delete(`/treatments/${treatment.id}/intakes/${day}`)
        onChange(intakes.filter((i) => i.intake_date !== day))
      } else {
        const res = await api.put(`/treatments/${treatment.id}/intakes/${day}`, { taken: state === 'taken' })
        onChange([...intakes.filter((i) => i.intake_date !== day), res.data])
      }
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać')), 'danger')
    } finally {
      setBusy(null)
    }
  }

  const stateOf = (day) => {
    const r = byDate.get(day)
    return r ? (r.taken ? 'taken' : 'missed') : null
  }
  const nextState = { null: 'taken', taken: 'missed', missed: null }

  const todayRecord = byDate.get(now)
  const showToday = editable && inTreatment(now)
  const days = Array.from({ length: GRID_DAYS }, (_, i) => addDays(now, i - GRID_DAYS + 1))

  return (
    <div className="rc-card">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
        <div className="rc-card-title mb-0"><i className="bi bi-capsule-pill" />{t('Dziennik leku')}</div>
        {stats.rate !== null && (
          <div className="text-end">
            <div className={`fs-5 fw-bold ${stats.rate >= 0.9 ? 'text-success' : stats.rate >= 0.8 ? 'text-warning-emphasis' : 'text-danger'}`}>
              {Math.round(stats.rate * 100)}%
            </div>
            <div className="small text-muted">{tn(stats.elapsed, { one: 'przyjętych dawek w ostatnim {n} dniu', few: 'przyjętych dawek w ostatnich {n} dniach', many: 'przyjętych dawek w ostatnich {n} dniach' })}</div>
          </div>
        )}
      </div>

      {showToday && (
        <div className="dose-today mb-3">
          <div>
            <div className="small text-muted">{t('Dzisiaj')} · {formatDate(now)}</div>
            <div className="fw-semibold">{ts(treatment.drug_name)} {formatNumber(plannedDoseOn(treatment, doses, now))} mg</div>
          </div>
          {todayRecord ? (
            <div className="d-flex align-items-center gap-2">
              <span className={todayRecord.taken ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>
                <i className={`bi bi-${todayRecord.taken ? 'check-circle-fill' : 'x-circle-fill'} me-1`} />
                {todayRecord.taken ? t('Przyjęta') : t('Pominięta')}
              </span>
              <button className="btn btn-sm btn-light" disabled={busy === now} onClick={() => save(now, null)}>{t('Cofnij')}</button>
            </div>
          ) : (
            <div className="d-flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={busy === now} onClick={() => save(now, 'taken')}>
                <i className="bi bi-check-lg me-1" />{t('Dawka przyjęta')}
              </button>
              <button className="btn btn-outline-secondary" disabled={busy === now} onClick={() => save(now, 'missed')}>
                {t('Pominięta')}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="dose-grid" role="list">
        {days.map((day) => {
          const state = stateOf(day)
          const active = inTreatment(day)
          const label = `${formatDate(day)}: ${state === 'taken' ? t('przyjęta ({dose} mg)', { dose: formatNumber(byDate.get(day).dose_mg) })
            : state === 'missed' ? t('pominięta') : active ? t('brak wpisu') : t('poza leczeniem')}`
          const cls = `dose-day ${state ?? (active ? 'empty' : 'outside')} ${day === now ? 'today' : ''}`
          const content = (
            <>
              <span className="dose-weekday">{t(WEEKDAY[parseDate(day).getDay()])}</span>
              <span>{Number(day.slice(8))}</span>
            </>
          )
          return editable && active ? (
            <button key={day} type="button" role="listitem" className={cls} title={`${label} - ${t('kliknij, aby zmienić')}`}
              aria-label={label} disabled={busy === day} onClick={() => save(day, nextState[state])}>{content}</button>
          ) : (
            <div key={day} role="listitem" className={cls} title={label} aria-label={label}>{content}</div>
          )
        })}
      </div>
      <div className="d-flex flex-wrap gap-3 small text-muted mt-2">
        <span><span className="dose-dot taken" />{t('przyjęta')}</span>
        <span><span className="dose-dot missed" />{t('pominięta')}</span>
        <span><span className="dose-dot empty" />{t('brak wpisu')}</span>
        {stats.elapsed > 0 && (
          <span className="ms-auto">
            {t('{taken} przyjętych · {missed} pominiętych · {unrecorded} bez wpisu', stats)}
          </span>
        )}
      </div>
      {editable && <div className="form-text">{t('Uzupełnić zapomniany dzień możesz, klikając go w kalendarzu.')}</div>}
    </div>
  )
}
