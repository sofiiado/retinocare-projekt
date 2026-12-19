import StatCard from './StatCard'
import { daysAgoLabel, daysBetween, today } from '../utils/dates'
import { cumulativeDose, entryStreak, formatNumber, latestLabs, severityTrend, targetDose } from '../utils/treatment'
import { t, tn } from '../i18n'

export default function TreatmentSummary({ treatment, symptoms, labs, doses, intakes = [] }) {
  const trend = severityTrend(symptoms)
  const latest = latestLabs(labs)
  const outOfRange = latest.filter((l) => l.out_of_range).length
  const lastEntry = symptoms.reduce((max, s) => (s.log_date > max ? s.log_date : max), '')
  const streak = entryStreak(symptoms)
  const cumulative = cumulativeDose(treatment, doses, undefined, intakes)
  const target = targetDose(treatment)

  let trendHint = t('za mało danych do porównania')
  let trendTone = 'info'
  if (trend.current !== null && trend.previous !== null) {
    const diff = trend.current - trend.previous
    if (Math.abs(diff) < 0.05) trendHint = t('bez zmian względem poprzedniego tygodnia')
    else if (diff < 0) { trendHint = t('↓ o {value} względem poprzedniego tygodnia', { value: formatNumber(-diff) }); trendTone = 'primary' }
    else { trendHint = t('↑ o {value} względem poprzedniego tygodnia', { value: formatNumber(diff) }); trendTone = 'warning' }
  } else if (trend.current === null) {
    trendHint = t('brak wpisów z ostatnich 7 dni')
  }

  return (
    <div className="row g-3">
      <div className="col-sm-6 col-xl-3">
        <StatCard icon="journal-check" label={t('Wpisy w dzienniku')} value={symptoms.length}
          hint={lastEntry
            ? t('ostatni: {when}', { when: daysAgoLabel(daysBetween(lastEntry, today())) })
              + (streak > 1 ? ` · ${tn(streak, { one: 'seria {n} dzień', few: 'seria {n} dni', many: 'seria {n} dni' })}` : '')
            : t('brak wpisów')} />
      </div>
      <div className="col-sm-6 col-xl-3">
        <StatCard icon="thermometer-half" tone={trendTone} label={t('Średnie nasilenie (7 dni)')}
          value={trend.current !== null ? `${formatNumber(trend.current)} / 5` : '-'} hint={trendHint} />
      </div>
      <div className="col-sm-6 col-xl-3">
        <StatCard icon="clipboard2-pulse" tone={outOfRange ? 'danger' : 'primary'} label={t('Wyniki poza normą')}
          value={outOfRange}
          hint={latest.length ? tn(latest.length, { one: 'wg najnowszego wyniku {n} badania', few: 'wg najnowszych wyników {n} badań', many: 'wg najnowszych wyników {n} badań' }) : t('brak wyników badań')} />
      </div>
      <div className="col-sm-6 col-xl-3">
        <StatCard icon="capsule" tone="accent" label={t('Dawka skumulowana')} value={`${formatNumber(cumulative, 0)} mg`}
          hint={target
            ? <>
                {t('{percent}% celu ({target} mg)', { percent: Math.round((cumulative / target) * 100), target: formatNumber(target, 0) })}
                <div className="progress mt-1" style={{ height: 5 }}>
                  <div className="progress-bar" style={{ width: `${Math.min(100, (cumulative / target) * 100)}%` }} />
                </div>
              </>
            : t('cel wyliczymy po podaniu wagi pacjenta')} />
      </div>
    </div>
  )
}
