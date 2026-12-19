import { useEffect, useState } from 'react'
import api from '../api/client'
import { usePatientTreatment } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import FinishedNotice from '../components/FinishedNotice'
import MoodHistory from '../components/MoodHistory'
import { MOOD_ALERT_SCORE } from '../utils/mood'
import SupportInfo from '../components/SupportInfo'
import { useToast } from '../hooks/useToast'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const QUESTIONS = [
  ['interest', 'Niewielkie zainteresowanie lub odczuwanie przyjemności z wykonywanych czynności'],
  ['mood', 'Uczucie smutku, przygnębienia lub beznadziejności'],
]
const ANSWERS = ['Wcale', 'Kilka dni', 'Więcej niż połowę dni', 'Niemal codziennie']

export default function PatientMood() {
  const notify = useToast()
  const treatment = usePatientTreatment()
  const [checks, setChecks] = useState(null)
  const [answers, setAnswers] = useState({ interest: null, mood: null })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!treatment) return
    api.get(`/treatments/${treatment.id}/mood`).then((r) => setChecks(r.data))
  }, [treatment])

  const header = (
    <PageHeader title={t('Samopoczucie')}
      subtitle={t('Krótka ankieta raz w tygodniu pomaga lekarzowi zauważyć zmiany nastroju w trakcie leczenia.')} />
  )
  if (treatment === undefined || (treatment && checks === null)) return <>{header}<Loading /></>
  if (treatment === null) return <>{header}<NoTreatment /></>

  const latest = checks[checks.length - 1]
  const doneToday = latest?.check_date === today()

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post(`/treatments/${treatment.id}/mood`, answers)
      setChecks([...checks, res.data])
      setAnswers({ interest: null, mood: null })
      notify(t('Zapisano ankietę'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać ankiety')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {header}
      <div className="row g-4">
        <div className="col-xl-7">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-chat-heart" />{t('Ankieta tygodniowa')}</div>
            {treatment.status !== 'active' ? <FinishedNotice /> : doneToday ? (
              latest.score >= MOOD_ALERT_SCORE ? <SupportInfo /> : (
                <div className="alert alert-light border mb-0">
                  <i className="bi bi-check2-circle text-primary me-2" />
                  {t('Dziękujemy, dzisiejsza ankieta jest zapisana. Kolejna za tydzień.')}
                </div>
              )
            ) : (
              <form onSubmit={submit}>
                <p className="text-muted">{t('Jak często w ciągu ostatnich 2 tygodni dokuczały Ci poniższe problemy?')}</p>
                {QUESTIONS.map(([key, text], qi) => (
                  <fieldset key={key} className="mb-4">
                    <legend className="fs-6 fw-semibold">{qi + 1}. {t(text)}</legend>
                    <div className="d-flex flex-wrap gap-2">
                      {ANSWERS.map((label, value) => (
                        <label key={value} className={`btn btn-sm ${answers[key] === value ? 'btn-primary' : 'btn-outline-secondary'}`}>
                          <input type="radio" className="visually-hidden" name={key} value={value} required
                            checked={answers[key] === value} onChange={() => setAnswers({ ...answers, [key]: value })} />
                          {t(label)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
                <button className="btn btn-primary" disabled={saving || answers.interest === null || answers.mood === null}>
                  <i className="bi bi-send me-1" />{t('Zapisz ankietę')}
                </button>
              </form>
            )}
          </div>
        </div>
        <div className="col-xl-5">
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-clock-history" />{t('Twoje wyniki')}</div>
            <MoodHistory checks={checks} />
            <div className="small text-muted mt-3">{t('Skala 0-6. Wynik od 3 oznacza, że warto porozmawiać z lekarzem.')}</div>
          </div>
        </div>
      </div>
    </>
  )
}
