import { usePatientTreatment, useTreatmentRecords } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import SymptomForm from '../components/SymptomForm'
import FinishedNotice from '../components/FinishedNotice'
import SymptomChart from '../components/SymptomChart'
import SymptomHistory from '../components/SymptomHistory'
import { t } from '../i18n'

export default function PatientSymptoms() {
  const treatment = usePatientTreatment()
  const { symptoms, setSymptoms, loaded } = useTreatmentRecords(treatment?.id)

  const header = <PageHeader title={t('Dziennik objawów')} subtitle={t('Zapisuj objawy regularnie, żeby lekarz widział, jak przebiega leczenie.')} />
  if (treatment === undefined) return <>{header}<Loading /></>
  if (treatment === null) return <>{header}<NoTreatment /></>

  return (
    <>
      {header}
      <div className="rc-card mb-4">
        <div className="rc-card-title"><i className="bi bi-pencil-square" />{t('Nowy wpis')}</div>
        {treatment.status === 'active'
          ? <SymptomForm treatmentId={treatment.id} onAdded={(s) => setSymptoms([...symptoms, s])} />
          : <FinishedNotice />}
      </div>
      {!loaded ? <Loading /> : (
        <div className="row g-4">
          <div className="col-12">
            <div className="rc-card h-100">
              <div className="rc-card-title"><i className="bi bi-graph-up" />{t('Nasilenie w czasie')}</div>
              <SymptomChart symptoms={symptoms} />
            </div>
          </div>
          <div className="col-12">
            <div className="rc-card h-100">
              <div className="rc-card-title"><i className="bi bi-clock-history" />{t('Historia wpisów')}</div>
              <SymptomHistory symptoms={symptoms} editable={treatment.status === 'active'} onChange={setSymptoms} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
