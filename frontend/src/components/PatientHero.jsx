import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { plannedDoseOn, treatmentProgress } from '../utils/treatment'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'
import LumiMascot from './LumiMascot'

export default function PatientHero({ user, treatment, doses, intakes, onIntakesChange }) {
  const notify = useToast()
  const [busy, setBusy] = useState(false)
  const now = today()
  const progress = treatmentProgress(treatment, now)
  const record = intakes.find((i) => i.intake_date === now)
  const dose = plannedDoseOn(treatment, doses, now)
  const active = treatment.status === 'active' && !progress.notStarted && !progress.overdue

  async function mark(taken) {
    setBusy(true)
    try {
      if (record && record.taken === taken) {
        await api.delete(`/treatments/${treatment.id}/intakes/${now}`)
        onIntakesChange(intakes.filter((i) => i.intake_date !== now))
      } else {
        const res = await api.put(`/treatments/${treatment.id}/intakes/${now}`, { taken })
        onIntakesChange([...intakes.filter((i) => i.intake_date !== now), res.data])
      }
      window.dispatchEvent(new Event('rc:refresh-badges'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać')), 'danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rc-hero mb-4">
      <div className="rc-hero-kicker">
        {treatment.status !== 'active' ? t('Leczenie zakończone')
          : progress.total ? t('Dzień {day} z {total}', { day: Math.max(progress.day, 0), total: progress.total })
            : t('Dzień {day} leczenia', { day: Math.max(progress.day, 0) })}
      </div>
      <h2>{t('Dzień dobry, {name}', { name: user.first_name })}</h2>
      {active ? (
        <>
          <div className="rc-hero-text">
            {t('Dzisiejsza dawka: {dose} mg ({drug}).', { dose, drug: ts(treatment.drug_name) })}{' '}
            {record ? (record.taken ? t('Zaznaczono jako przyjętą - świetnie!') : t('Zaznaczono jako pominiętą.'))
              : t('Pamiętaj, by przyjąć ją z posiłkiem.')}
          </div>
          {progress.percent !== null && (
            <div className="rc-hero-progress" role="progressbar" aria-label={t('Postęp leczenia')}
              aria-valuenow={Math.round(progress.percent)} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${progress.percent}%` }} />
            </div>
          )}
          <div className="rc-hero-actions">
            <button className={`btn ${record?.taken === true ? 'btn-ink' : 'btn-light'}`} disabled={busy}
              aria-pressed={record?.taken === true} onClick={() => mark(true)}>
              <i className="bi bi-check2-circle me-1" />{t('Dawka przyjęta')}
            </button>
            <button className={`btn ${record?.taken === false ? 'btn-ink' : 'btn-light'}`} disabled={busy}
              aria-pressed={record?.taken === false} onClick={() => mark(false)}>
              <i className="bi bi-x-circle me-1" />{t('Pominięta')}
            </button>
          </div>
        </>
      ) : (
        <div className="rc-hero-text">{t('Oto podsumowanie Twojego leczenia.')}</div>
      )}
      <LumiMascot size={150} />
    </section>
  )
}
