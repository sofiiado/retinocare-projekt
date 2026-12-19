import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { usePatientTreatment, useTreatmentRecords } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import SubstituteNotice from '../components/SubstituteNotice'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import TreatmentInfo from '../components/TreatmentInfo'
import TreatmentSummary from '../components/TreatmentSummary'
import SymptomChart from '../components/SymptomChart'
import LabsTable from '../components/LabsTable'
import ScheduleCard from '../components/ScheduleCard'
import DoseTracker from '../components/DoseTracker'
import VisitsCard from '../components/VisitsCard'
import PatientHero from '../components/PatientHero'
import LumiCard from '../components/LumiCard'
import { useLumi } from '../hooks/useLumi'
import { today } from '../utils/dates'
import { t } from '../i18n'

export default function PatientDashboard() {
  const { user } = useAuth()
  const treatment = usePatientTreatment()
  const { symptoms, labs, doses, intakes, setIntakes, loaded } = useTreatmentRecords(treatment?.id)
  const lumi = useLumi()

  const title = t('Dzień dobry, {name}', { name: user.first_name })
  if (treatment === undefined) return <><PageHeader title={title} /><Loading /></>
  if (treatment === null) return <><PageHeader title={title} /><NoTreatment /></>

  const loggedToday = symptoms.some((s) => s.log_date === today())

  return (
    <>
      <SubstituteNotice />

      {loaded ? (
        <PatientHero user={user} treatment={treatment} doses={doses} intakes={intakes} onIntakesChange={setIntakes} />
      ) : <Loading />}

      <div className="d-flex flex-wrap gap-2 mb-4">
        {treatment.status === 'active' && (
          <Link to="/patient/symptoms" className="btn btn-ink">
            <i className="bi bi-plus-lg me-1" />{loaded && !loggedToday ? t('Dodaj dzisiejszy wpis') : t('Dodaj wpis')}
          </Link>
        )}
        <Link to={`/report/${treatment.id}`} className="btn btn-light">
          <i className="bi bi-file-earmark-pdf me-1" />{t('Pobierz raport na wizytę')}
        </Link>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-xl-7">
          {loaded && <DoseTracker treatment={treatment} doses={doses} intakes={intakes} onChange={(list) => {
            setIntakes(list)
            window.dispatchEvent(new Event('rc:refresh-badges'))
          }} />}
        </div>
        <div className="col-xl-5"><LumiCard lumi={lumi} /></div>
      </div>

      {treatment.status === 'active' && <div className="mb-4"><ScheduleCard treatmentId={treatment.id} /></div>}

      <div className="mb-4"><VisitsCard treatment={treatment} /></div>

      <div className="mb-4"><TreatmentInfo treatment={treatment} doses={doses} intakes={intakes} title={t('Twoje leczenie')} /></div>

      {!loaded ? <Loading /> : (
        <>
          <div className="mb-4"><TreatmentSummary treatment={treatment} symptoms={symptoms} labs={labs} doses={doses} intakes={intakes} /></div>
          <div className="row g-4">
            <div className="col-xl-7">
              <div className="rc-card h-100">
                <div className="rc-card-title"><i className="bi bi-graph-up" />{t('Postęp objawów')}</div>
                <SymptomChart symptoms={symptoms} />
              </div>
            </div>
            <div className="col-xl-5">
              <div className="rc-card h-100">
                <div className="d-flex justify-content-between">
                  <div className="rc-card-title"><i className="bi bi-clipboard2-pulse" />{t('Ostatnie wyniki badań')}</div>
                  {labs.length > 0 && <Link to="/patient/labs" className="small">{t('Wszystkie')}</Link>}
                </div>
                <LabsTable labs={labs.slice(-5)} compact />
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
