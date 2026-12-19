import { useEffect, useState } from 'react'
import { ACNE_GRADES, VISIT_STATUS, formatVisitTime } from '../utils/visits'
import { Link, useParams } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useTreatmentRecords } from '../hooks/useTreatment'
import Loading from '../components/Loading'
import Logo from '../components/Logo'
import EmptyState from '../components/EmptyState'
import SymptomChart from '../components/SymptomChart'
import LabTrendCharts from '../components/LabTrendCharts'
import LabsTable from '../components/LabsTable'
import MoodHistory from '../components/MoodHistory'
import PregnancyHistory from '../components/PregnancyHistory'
import AuthImage from '../components/AuthImage'
import { formatDate, formatDateTime } from '../utils/dates'
import {
  STATUS_LABEL, adherenceStats, cumulativeDose, formatNumber, severityTrend, targetDose, treatmentProgress,
} from '../utils/treatment'
import { t, ts } from '../i18n'

function symptomSummary(symptoms) {
  const byName = new Map()
  for (const s of [...symptoms].sort((a, b) => a.log_date.localeCompare(b.log_date))) {
    const row = byName.get(s.symptom) ?? { name: s.symptom, count: 0, max: 0, last: null }
    row.count += 1
    row.max = Math.max(row.max, s.severity)
    row.last = s
    byName.set(s.symptom, row)
  }
  return [...byName.values()].sort((a, b) => b.last.log_date.localeCompare(a.last.log_date))
}

function photoPairs(photos) {
  const byArea = new Map()
  for (const p of photos) byArea.set(p.body_area, [...(byArea.get(p.body_area) ?? []), p])
  return [...byArea.entries()].map(([area, list]) => ({ area, first: list[0], last: list[list.length - 1] }))
}

function Section({ title, children }) {
  return (
    <section className="report-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default function TreatmentReport() {
  const { id } = useParams()
  const { user } = useAuth()
  const [treatment, setTreatment] = useState(undefined)
  const [patientName, setPatientName] = useState('')
  const [extra, setExtra] = useState(null)
  const [generatedAt] = useState(() => new Date().toISOString())
  const { symptoms, labs, doses, intakes, loaded } = useTreatmentRecords(treatment?.id)

  useEffect(() => {
    api.get(`/treatments/${id}`).then((r) => setTreatment(r.data)).catch(() => setTreatment(null))
  }, [id])

  useEffect(() => {
    if (!treatment) return
    const isDoctor = user.role === 'doctor'
    Promise.all([
      api.get(`/treatments/${id}/mood`),
      treatment.pregnancy_prevention ? api.get(`/treatments/${id}/pregnancy`) : Promise.resolve({ data: [] }),
      api.get(`/treatments/${id}/photos`),
      api.get(`/treatments/${id}/visits`),
      isDoctor ? api.get('/alerts') : Promise.resolve({ data: [] }),
      isDoctor ? api.get('/users/patients') : Promise.resolve({ data: [user] }),
    ]).then(([mood, pregnancy, photos, visits, alerts, patients]) => {
      setExtra({
        mood: mood.data,
        pregnancy: pregnancy.data,
        photos: photos.data,
        visits: visits.data,
        alerts: alerts.data.filter((a) => a.treatment_id === treatment.id),
      })
      const p = patients.data.find((x) => x.id === treatment.patient_id)
      setPatientName(p ? `${p.first_name} ${p.last_name} (${p.email})` : t('Pacjent #{id}', { id: treatment.patient_id }))
    })
  }, [treatment, id, user])

  const back = user.role === 'doctor' ? `/doctor/treatments/${id}` : '/patient'
  if (treatment === undefined || (treatment && (!loaded || !extra))) return <Loading text={t('Przygotowywanie raportu…')} />
  if (treatment === null) {
    return <div className="container py-5"><EmptyState icon="question-circle" title={t('Nie znaleziono leczenia')} /></div>
  }

  const progress = treatmentProgress(treatment)
  const cumulative = cumulativeDose(treatment, doses, undefined, intakes)
  const adherence = adherenceStats(treatment, intakes)
  const target = targetDose(treatment)
  const trend = severityTrend(symptoms)
  const summary = symptomSummary(symptoms)

  return (
    <div className="report">
      <div className="report-toolbar no-print">
        <Link to={back} className="btn btn-outline-secondary btn-sm"><i className="bi bi-arrow-left me-1" />{t('Wróć')}</Link>
        <span className="text-muted small d-none d-md-inline">{t('W oknie drukowania wybierz „Zapisz jako PDF”.')}</span>
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
          <i className="bi bi-file-earmark-pdf me-1" />{t('Drukuj / zapisz jako PDF')}
        </button>
      </div>

      <header className="report-header">
        <Logo />
        <div className="text-end">
          <div className="fw-bold fs-5">{t('Raport z leczenia')}</div>
          <div className="small text-muted">{t('wygenerowano {date}', { date: formatDateTime(generatedAt) })}</div>
        </div>
      </header>

      <Section title={t('Pacjent i leczenie')}>
        <table className="table table-sm report-facts">
          <tbody>
            <tr><th>{t('Pacjent')}</th><td>{patientName}</td><th>{t('Status')}</th><td>{t(STATUS_LABEL[treatment.status] ?? treatment.status)}</td></tr>
            <tr><th>{t('Lek')}</th><td>{ts(treatment.drug_name)}</td><th>{t('Dawka dobowa')}</th><td>{formatNumber(treatment.daily_dose_mg)} mg</td></tr>
            <tr>
              <th>{t('Okres')}</th>
              <td>{formatDate(treatment.start_date)} - {treatment.end_date ? formatDate(treatment.end_date) : t('bez daty końca')}</td>
              <th>{t('Postęp')}</th>
              <td>{progress.total ? t('dzień {day} z {total}', { day: Math.min(progress.day, progress.total), total: progress.total }) : t('dzień {day}', { day: progress.day })}</td>
            </tr>
            <tr>
              <th>{t('Masa ciała')}</th><td>{treatment.weight_kg ? `${formatNumber(treatment.weight_kg)} kg` : '-'}</td>
              <th>{t('Dawka skumulowana')}</th>
              <td>
                {formatNumber(cumulative, 0)} mg
                {target && ` (${t('{percent}% z {target} mg', { percent: Math.round((cumulative / target) * 100), target: formatNumber(target, 0) })})`}
              </td>
            </tr>
            <tr>
              <th>{t('Historia dawek')}</th>
              <td colSpan={3}>{doses.map((d) => `${t('od {date}:', { date: formatDate(d.start_date) })} ${formatNumber(d.daily_dose_mg)} mg`).join(' · ') || '-'}</td>
            </tr>
            <tr>
              <th>{t('Dziennik leku')}</th>
              <td colSpan={3}>
                {intakes.length === 0 ? t('nie prowadzono (dawka skumulowana według planu)')
                  : t('ostatnie {days} dni: {taken} przyjętych, {missed} pominiętych, {unrecorded} bez wpisu ({rate}% przyjętych dawek); pominięte dawki łącznie: {total}', {
                    days: adherence.elapsed, taken: adherence.taken, missed: adherence.missed, unrecorded: adherence.unrecorded,
                    rate: Math.round(adherence.rate * 100), total: intakes.filter((i) => !i.taken).length,
                  })}
              </td>
            </tr>
            {treatment.notes && <tr><th>{t('Uwagi')}</th><td colSpan={3}>{treatment.notes}</td></tr>}
          </tbody>
        </table>
      </Section>

      {extra.alerts.length > 0 && (
        <Section title={t('Wymaga uwagi')}>
          <ul className="mb-0">
            {extra.alerts.map((a, i) => <li key={i}><strong>{formatDate(a.date)}:</strong> {ts(a.message)}</li>)}
          </ul>
        </Section>
      )}

      <Section title={t('Objawy')}>
        <p className="mb-2">
          {t('Wpisów w dzienniku:')} <strong>{symptoms.length}</strong>. {t('Średnie nasilenie z ostatnich 7 dni:')}{' '}
          <strong>{trend.current !== null ? `${formatNumber(trend.current)} / 5` : t('brak danych')}</strong>
          {trend.previous !== null && ` (${t('tydzień wcześniej {value} / 5', { value: formatNumber(trend.previous) })})`}.
        </p>
        <div className="report-chart"><SymptomChart symptoms={symptoms} height={230} /></div>
        {summary.length > 0 && (
          <table className="table table-sm mt-3">
            <thead><tr><th>{t('Objaw')}</th><th>{t('Wpisów')}</th><th>{t('Najwyższe')}</th><th>{t('Ostatnie')}</th></tr></thead>
            <tbody>
              {summary.map((r) => (
                <tr key={r.name}>
                  <td>{ts(r.name)}</td><td>{r.count}</td><td>{r.max} / 5</td>
                  <td>{r.last.severity} / 5 ({formatDate(r.last.log_date)})</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {extra.visits.length > 0 && (
        <Section title={t('Wizyty kontrolne')}>
          <table className="table table-sm report-table">
            <thead><tr><th>{t('Termin')}</th><th>{t('Status')}</th><th>{t('Ocena IGA')}</th>{user.role === 'doctor' && <th>{t('Notatka lekarza')}</th>}</tr></thead>
            <tbody>
              {extra.visits.map((v) => (
                <tr key={v.id}>
                  <td>{formatVisitTime(v.scheduled_at)}</td>
                  <td>{t(VISIT_STATUS[v.status])}</td>
                  <td>{v.acne_grade !== null ? `${v.acne_grade} - ${t(ACNE_GRADES[v.acne_grade].label)}` : '-'}</td>
                  {user.role === 'doctor' && <td>{v.doctor_note ?? ''}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section title={t('Wyniki badań')}>
        {labs.length > 0 && <div className="report-chart mb-3"><LabTrendCharts labs={labs} /></div>}
        <LabsTable labs={labs} />
      </Section>

      <div className="row g-4 report-two">
        <div className="col-6">
          <Section title={t('Samopoczucie (PHQ-2)')}>
            <MoodHistory checks={extra.mood} limit={6} />
          </Section>
        </div>
        {treatment.pregnancy_prevention && (
          <div className="col-6">
            <Section title={t('Program zapobiegania ciąży')}>
              <PregnancyHistory checks={extra.pregnancy} limit={6} />
            </Section>
          </div>
        )}
      </div>

      {extra.photos.length > 0 && (
        <Section title={t('Zdjęcia skóry: pierwsze i ostatnie')}>
          {photoPairs(extra.photos).map(({ area, first, last }) => (
            <div key={area} className="mb-3">
              <div className="fw-semibold mb-2">{ts(area)}</div>
              <div className="row g-2">
                {[first, last].filter((p, i) => i === 0 || p.id !== first.id).map((p) => (
                  <div key={p.id} className="col-6">
                    <AuthImage photoId={p.id} alt={`${ts(area)} - ${formatDate(p.taken_date)}`} className="report-photo" />
                    <div className="small text-muted mt-1">{formatDate(p.taken_date)}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}

      <footer className="report-footer">
        RetinoCare · {t('raport ma charakter pomocniczy i nie zastępuje dokumentacji medycznej.')}
      </footer>
    </div>
  )
}
