import { useEffect, useState } from 'react'
import api from '../api/client'
import { usePatientTreatment } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import EmptyState from '../components/EmptyState'
import FinishedNotice from '../components/FinishedNotice'
import PregnancyHistory from '../components/PregnancyHistory'
import { useToast } from '../hooks/useToast'
import { addDays, formatDate, today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const INTERVAL_DAYS = 30

function Choice({ name, value, onChange, options }) {
  return (
    <div className="d-flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <label key={label} className={`btn btn-sm ${value === v ? 'btn-primary' : 'btn-outline-secondary'}`}>
          <input type="radio" className="visually-hidden" name={name} required checked={value === v} onChange={() => onChange(v)} />
          {t(label)}
        </label>
      ))}
    </div>
  )
}

export default function PatientPregnancy() {
  const notify = useToast()
  const treatment = usePatientTreatment()
  const [checks, setChecks] = useState(null)
  const [form, setForm] = useState({ test_negative: null, contraception: null })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!treatment?.pregnancy_prevention) return
    api.get(`/treatments/${treatment.id}/pregnancy`).then((r) => setChecks(r.data))
  }, [treatment])

  const header = (
    <PageHeader title={t('Program zapobiegania ciąży')}
      subtitle={t('Izotretynoina może poważnie uszkodzić płód, dlatego co miesiąc potwierdzasz ujemny test i stosowanie antykoncepcji.')} />
  )
  if (treatment === undefined) return <>{header}<Loading /></>
  if (treatment === null) return <>{header}<NoTreatment /></>
  if (!treatment.pregnancy_prevention) {
    return <>{header}<div className="rc-card"><EmptyState icon="shield-check" title={t('Twoje leczenie nie jest objęte programem')} /></div></>
  }
  if (checks === null) return <>{header}<Loading /></>

  const last = checks[checks.length - 1]
  const due = last ? addDays(last.check_date, INTERVAL_DAYS) : treatment.start_date
  const doneToday = last?.check_date === today()

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post(`/treatments/${treatment.id}/pregnancy`, form)
      setChecks([...checks, res.data])
      setForm({ test_negative: null, contraception: null })
      notify(t('Zapisano potwierdzenie'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać potwierdzenia')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  const urgent = doneToday && !last.test_negative

  return (
    <>
      {header}
      <div className="row g-4">
        <div className="col-xl-7">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-shield-plus" />{t('Comiesięczne potwierdzenie')}</div>
            {treatment.status !== 'active' ? <FinishedNotice /> : urgent ? (
              <div className="alert alert-danger mb-0">
                <div className="fw-semibold mb-1"><i className="bi bi-exclamation-octagon me-2" />{t('Przerwij przyjmowanie leku')}</div>
                {t('Dodatni test ciążowy wymaga pilnego kontaktu z lekarzem prowadzącym. Lekarz dostał już alert. W nagłej sytuacji dzwoń pod 112.')}
              </div>
            ) : doneToday ? (
              <div className="alert alert-light border mb-0">
                <i className="bi bi-check2-circle text-primary me-2" />
                {t('Dziękujemy. Następne potwierdzenie do {date}.', { date: formatDate(due) })}
              </div>
            ) : (
              <form onSubmit={submit}>
                <p className={due < today() ? 'text-danger fw-semibold' : 'text-muted'}>
                  {due < today() ? t('Termin minął {date} - uzupełnij potwierdzenie.', { date: formatDate(due) }) : t('Termin: {date}.', { date: formatDate(due) })}
                </p>
                <div className="mb-3">
                  <div className="fw-semibold mb-2">{t('Wynik testu ciążowego')}</div>
                  <Choice name="test" value={form.test_negative} onChange={(v) => setForm({ ...form, test_negative: v })}
                    options={[[true, 'Ujemny'], [false, 'Dodatni']]} />
                </div>
                <div className="mb-4">
                  <div className="fw-semibold mb-2">{t('Czy stosujesz skuteczną antykoncepcję?')}</div>
                  <Choice name="contraception" value={form.contraception} onChange={(v) => setForm({ ...form, contraception: v })}
                    options={[[true, 'Tak'], [false, 'Nie']]} />
                </div>
                <button className="btn btn-primary" disabled={saving || form.test_negative === null || form.contraception === null}>
                  <i className="bi bi-check-lg me-1" />{t('Potwierdź')}
                </button>
              </form>
            )}
          </div>
        </div>
        <div className="col-xl-5">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-clock-history" />{t('Historia')}</div>
            <PregnancyHistory checks={checks} />
          </div>
        </div>
      </div>
    </>
  )
}
