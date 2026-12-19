import { usePatientTreatment, useTreatmentRecords } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import LabsTable from '../components/LabsTable'
import LabTrendCharts from '../components/LabTrendCharts'
import { t } from '../i18n'

export default function PatientLabs() {
  const treatment = usePatientTreatment()
  const { labs, loaded } = useTreatmentRecords(treatment?.id)

  const header = (
    <PageHeader title={t('Wyniki badań')}
      subtitle={t('Wyniki dodane przez lekarza. Jasnopomarańczowy pas na wykresie oznacza zakres normy.')} />
  )
  if (treatment === undefined) return <>{header}<Loading /></>
  if (treatment === null) return <>{header}<NoTreatment /></>
  if (!loaded) return <>{header}<Loading /></>

  return (
    <>
      {header}
      {labs.length > 0 && <div className="mb-4"><LabTrendCharts labs={labs} /></div>}
      <div className="rc-card">
        <div className="rc-card-title"><i className="bi bi-table" />{t('Wszystkie wyniki')}</div>
        <LabsTable labs={labs} />
      </div>
    </>
  )
}
