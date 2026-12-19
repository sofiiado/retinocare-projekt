import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/client'
import { useTreatmentRecords } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../hooks/useAuth'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'
import SymptomChart from '../components/SymptomChart'
import SymptomHistory from '../components/SymptomHistory'
import LabsTable from '../components/LabsTable'
import LabForm from '../components/LabForm'
import LabTrendCharts from '../components/LabTrendCharts'
import SkinPhotos from '../components/SkinPhotos'
import MoodHistory from '../components/MoodHistory'
import ScheduleCard from '../components/ScheduleCard'
import PregnancyHistory from '../components/PregnancyHistory'
import FinishedNotice from '../components/FinishedNotice'
import AlertList from '../components/AlertList'
import TreatmentInfo from '../components/TreatmentInfo'
import TreatmentEditForm from '../components/TreatmentEditForm'
import TreatmentSummary from '../components/TreatmentSummary'
import DoseTracker from '../components/DoseTracker'
import VisitsCard from '../components/VisitsCard'
import { t } from '../i18n'

export default function TreatmentDetail() {
  const { user } = useAuth()
  const { id } = useParams()
  const [treatment, setTreatment] = useState(undefined)
  const [patient, setPatient] = useState(null)
  const [editing, setEditing] = useState(false)
  const [alerts, setAlerts] = useState([])
  const [mood, setMood] = useState([])
  const [pregnancy, setPregnancy] = useState([])
  const { symptoms, labs, setLabs, doses, setDoses, intakes, setIntakes, loaded } = useTreatmentRecords(treatment?.id)

  useEffect(() => {
    api.get(`/treatments/${id}`)
      .then((r) => {
        setTreatment(r.data)
        return api.get('/users/patients')
          .then((p) => setPatient(p.data.find((x) => x.id === r.data.patient_id) ?? null))
      })
      .catch(() => setTreatment(null))
  }, [id])

  useEffect(() => {
    api.get(`/treatments/${id}/mood`).then((r) => setMood(r.data)).catch(() => {})
    api.get(`/treatments/${id}/pregnancy`).then((r) => setPregnancy(r.data)).catch(() => {})
  }, [id])

  useEffect(() => {
    api.get('/alerts').then((r) => {
      const own = r.data.filter((a) => a.treatment_id === Number(id))
      setAlerts(own)
      if (own.some((a) => !a.read)) {
        api.post('/alerts/read', { treatment_id: Number(id) })
          .then(() => window.dispatchEvent(new Event('rc:refresh-badges')))
          .catch(() => {})
      }
    })
  }, [id, labs.length, treatment?.status])

  if (treatment === undefined) return <Loading />
  if (treatment === null) {
    return (
      <div className="rc-card">
        <EmptyState icon="question-circle" title={t('Nie znaleziono leczenia')}
          action={<Link to="/doctor" className="btn btn-primary">{t('Wróć do pulpitu')}</Link>}>
          {t('To leczenie nie istnieje albo nie jesteś jego lekarzem prowadzącym.')}
        </EmptyState>
      </div>
    )
  }

  const name = patient ? `${patient.first_name} ${patient.last_name}` : t('Pacjent #{id}', { id: treatment.patient_id })

  return (
    <>
      <Link to="/doctor" className="small text-decoration-none"><i className="bi bi-arrow-left me-1" />{t('Pulpit')}</Link>
      <PageHeader title={name} subtitle={patient?.email}>
        <Link to={`/doctor/messages?t=${treatment.id}`} className="btn btn-outline-primary">
          <i className="bi bi-chat-dots me-1" />{t('Wiadomości')}
        </Link>
        <Link to={`/report/${treatment.id}`} className="btn btn-outline-primary">
          <i className="bi bi-file-earmark-pdf me-1" />{t('Raport PDF')}
        </Link>
      </PageHeader>

      {treatment.doctor_id !== user.id && (
        <div className="alert alert-info d-flex align-items-center gap-2 mb-4">
          <i className="bi bi-arrow-left-right" />
          {t('Prowadzisz to leczenie w zastępstwie lekarza prowadzącego. Dostęp wygaśnie po zakończeniu zastępstwa.')}
        </div>
      )}

      {alerts.length > 0 && (
        <div className="rc-card mb-4">
          <div className="rc-card-title"><i className="bi bi-bell" />{t('Wymaga uwagi')}</div>
          <AlertList alerts={alerts} showPatient={false} />
        </div>
      )}

      <div className="mb-4">
        {editing ? (
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-pencil" />{t('Edycja leczenia')}</div>
            <TreatmentEditForm treatment={treatment} onCancel={() => setEditing(false)}
              onSaved={(saved) => {
                setTreatment(saved)
                setEditing(false)
                api.get(`/treatments/${saved.id}/doses`).then((r) => setDoses(r.data))
              }} />
          </div>
        ) : (
          <TreatmentInfo treatment={treatment} doses={doses} intakes={intakes} action={
            <button className="btn btn-sm btn-outline-primary" onClick={() => setEditing(true)}>
              <i className="bi bi-pencil me-1" />{t('Edytuj')}
            </button>
          } />
        )}
      </div>

      {!loaded ? <Loading /> : (
        <>
          <div className="mb-4"><TreatmentSummary treatment={treatment} symptoms={symptoms} labs={labs} doses={doses} intakes={intakes} /></div>
          <div className="mb-4">
            <DoseTracker treatment={treatment} doses={doses} intakes={intakes} onChange={setIntakes} readOnly />
          </div>
          <div className="mb-4"><VisitsCard treatment={treatment} editable
            calendarTitle={patient ? t('Wizyta kontrolna - {name}', { name: `${patient.first_name} ${patient.last_name[0]}.` }) : undefined} /></div>
          <div className="row g-4 mb-4">
            <div className="col-xl-7">
              <div className="rc-card h-100">
                <div className="rc-card-title"><i className="bi bi-graph-up" />{t('Postęp objawów')}</div>
                <SymptomChart symptoms={symptoms} />
              </div>
            </div>
            <div className="col-xl-5">
              <div className="rc-card h-100">
                <div className="rc-card-title"><i className="bi bi-clock-history" />{t('Ostatnie wpisy pacjenta')}</div>
                <SymptomHistory symptoms={symptoms} limit={8} />
              </div>
            </div>
          </div>

          <div className="row g-4 mb-4">
            <div className="col-xl-5">
              <div className="rc-card h-100">
                <div className="rc-card-title"><i className="bi bi-chat-heart" />{t('Samopoczucie (PHQ-2)')}</div>
                <MoodHistory checks={mood} limit={5} />
              </div>
            </div>
            <div className="col-xl-7">
              {treatment.status === 'active' && <ScheduleCard treatmentId={treatment.id} patientView={false} />}
              {treatment.pregnancy_prevention && (
                <div className="rc-card mt-4">
                  <div className="rc-card-title"><i className="bi bi-shield-plus" />{t('Program zapobiegania ciąży')}</div>
                  <PregnancyHistory checks={pregnancy} limit={4} />
                </div>
              )}
            </div>
          </div>

          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-clipboard2-pulse" />{t('Wyniki badań')}</div>
            {labs.length > 0 && <div className="lab-charts-inset mb-4"><LabTrendCharts labs={labs} /></div>}
            <LabsTable labs={labs} editable={treatment.status === 'active'} onChange={setLabs} />
            <hr className="my-4" />
            {treatment.status === 'active' ? (
              <>
                <h6 className="mb-3">{t('Dodaj wynik')}</h6>
                <LabForm treatmentId={treatment.id} onAdded={(l) => setLabs([...labs, l])} />
              </>
            ) : <FinishedNotice />}
          </div>

          <h5 className="mt-5 mb-3"><i className="bi bi-camera me-2 text-primary" />{t('Zdjęcia skóry')}</h5>
          <SkinPhotos treatmentId={treatment.id} readOnly={treatment.status !== 'active'} />
        </>
      )}
    </>
  )
}
