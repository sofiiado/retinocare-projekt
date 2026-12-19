import { formatDate } from '../utils/dates'
import { STATUS_LABEL, formatNumber, targetDose, targetReachDate } from '../utils/treatment'
import TreatmentProgress from './TreatmentProgress'
import { t, ts } from '../i18n'

function Field({ label, children }) {
  return <div className="col-6"><div className="stat-label">{label}</div><div className="fw-semibold">{children}</div></div>
}

export default function TreatmentInfo({ treatment, doses = [], intakes = [], title = t('Leczenie'), action }) {
  const finished = treatment.status === 'finished'
  const target = targetDose(treatment)
  const reach = !finished ? targetReachDate(treatment, doses, undefined, intakes) : null

  return (
    <div className="rc-card">
      <div className="d-flex justify-content-between align-items-start gap-2">
        <div className="rc-card-title">
          <i className="bi bi-capsule" />{title}
          <span className={`badge rounded-pill ${finished ? 'text-bg-light' : 'bg-success-subtle text-success-emphasis'}`}>
            {t(STATUS_LABEL[treatment.status] ?? treatment.status)}
          </span>
          {treatment.pregnancy_prevention && (
            <span className="badge rounded-pill bg-info-subtle text-info-emphasis">
              <i className="bi bi-shield-plus me-1" />{t('program zapobiegania ciąży')}
            </span>
          )}
        </div>
        {action}
      </div>
      <div className="row g-4 align-items-center">
        <div className="col-lg-5">
          <div className="row g-3">
            <Field label={t('Lek')}>{ts(treatment.drug_name)}</Field>
            <Field label={t('Dawka dobowa')}>{formatNumber(treatment.daily_dose_mg)} mg</Field>
            <Field label={t('Początek')}>{formatDate(treatment.start_date)}</Field>
            <Field label={t('Planowany koniec')}>{treatment.end_date ? formatDate(treatment.end_date) : '-'}</Field>
            <Field label={t('Masa ciała')}>{treatment.weight_kg ? `${formatNumber(treatment.weight_kg)} kg` : '-'}</Field>
            <Field label={t('Dawka docelowa')}>
              {target ? `${formatNumber(target, 0)} mg` : '-'}
              <span className="fw-normal text-muted small"> ({formatNumber(treatment.target_mg_per_kg)} mg/kg)</span>
            </Field>
            <Field label={t('Badania kontrolne')}>{t('co {days} dni', { days: treatment.lab_interval_days })}</Field>
          </div>
        </div>
        <div className="col-lg-7">
          <TreatmentProgress treatment={treatment} />
          {reach && (
            <div className="small text-muted mt-2">
              <i className="bi bi-bullseye me-1" />
              {t('Przy obecnej dawce cel zostanie osiągnięty ok.')} <strong>{formatDate(reach)}</strong>
            </div>
          )}
        </div>
        {doses.length > 1 && (
          <div className="col-12">
            <div className="stat-label mb-1">{t('Historia dawek')}</div>
            <div className="d-flex flex-wrap gap-2">
              {doses.map((d) => (
                <span key={d.id} className="badge rounded-pill bg-light text-dark border fw-normal px-3 py-2">
                  {t('od {date}:', { date: formatDate(d.start_date) })} <strong>{formatNumber(d.daily_dose_mg)} mg</strong>
                </span>
              ))}
            </div>
          </div>
        )}
        {treatment.notes && (
          <div className="col-12">
            <div className="stat-label">{t('Uwagi lekarza')}</div>
            <div style={{ whiteSpace: 'pre-line' }}>{treatment.notes}</div>
          </div>
        )}
      </div>
    </div>
  )
}
