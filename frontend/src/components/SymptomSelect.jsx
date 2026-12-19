import { useSymptomCatalog } from '../hooks/useSymptomCatalog'
import { t, ts } from '../i18n'

export default function SymptomSelect({ value, onChange, className = 'form-select', ...props }) {
  const { symptoms, other } = useSymptomCatalog()
  const legacy = value && !symptoms.includes(value) && value !== other && symptoms.length > 0
  return (
    <select className={className} value={value} onChange={onChange} required {...props}>
      <option value="">{t('Wybierz objaw…')}</option>
      {legacy && <option value={value}>{ts(value)}</option>}
      {symptoms.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
      <option value={other}>{t('{name} (opisz w notatce)', { name: ts(other) })}</option>
    </select>
  )
}
