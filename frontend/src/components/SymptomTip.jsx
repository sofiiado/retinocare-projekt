import { Link } from 'react-router-dom'
import { useSymptomCatalog } from '../hooks/useSymptomCatalog'
import { t, ts } from '../i18n'

export default function SymptomTip({ symptom, severity }) {
  const { tips, disclaimer } = useSymptomCatalog()
  const tip = tips?.[symptom]
  if (!tip) return null
  return (
    <div className="symptom-tip">
      <div className="d-flex gap-2">
        <i className="bi bi-lightbulb text-primary" />
        <div><span className="fw-semibold">{t('Co możesz zrobić:')} </span>{ts(tip.tip)}</div>
      </div>
      <div className="d-flex gap-2 mt-2">
        <i className="bi bi-telephone text-warning-emphasis" />
        <div>
          <span className="fw-semibold">{t('Skontaktuj się z lekarzem, gdy:')} </span>{ts(tip.warning)}
          {' '}<Link to="/patient/messages">{t('Napisz do lekarza')}</Link>
        </div>
      </div>
      {tip.urgent && (
        <div className="d-flex gap-2 mt-2 text-danger">
          <i className="bi bi-exclamation-octagon" />
          <div><span className="fw-semibold">{t('Pilnie:')} </span>{ts(tip.urgent)}</div>
        </div>
      )}
      {severity >= 4 && (
        <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small">
          <i className="bi bi-exclamation-triangle me-1" />
          {t('Zaznaczasz silne nasilenie - lekarz zobaczy alert, ale jeśli objaw Cię niepokoi, napisz do niego od razu.')}
        </div>
      )}
      <div className="small text-muted mt-2">{ts(disclaimer)}</div>
    </div>
  )
}
