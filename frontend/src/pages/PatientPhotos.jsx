import { usePatientTreatment } from '../hooks/useTreatment'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import NoTreatment from '../components/NoTreatment'
import SkinPhotos from '../components/SkinPhotos'
import { t } from '../i18n'

export default function PatientPhotos() {
  const treatment = usePatientTreatment()
  const header = (
    <PageHeader title={t('Zdjęcia skóry')}
      subtitle={t('Porównaj, jak zmienia się skóra w trakcie leczenia. Zdjęcia widzisz tylko Ty i Twój lekarz.')} />
  )
  if (treatment === undefined) return <>{header}<Loading /></>
  if (treatment === null) return <>{header}<NoTreatment /></>
  return <>{header}<SkinPhotos treatmentId={treatment.id} readOnly={treatment.status !== 'active'} /></>
}
