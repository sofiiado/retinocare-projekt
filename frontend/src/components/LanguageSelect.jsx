import { useLanguage } from '../hooks/useLanguage'
import { LANGUAGES, t } from '../i18n'

export default function LanguageSelect({ className = '' }) {
  const { language, setLanguage } = useLanguage()
  return (
    <label className={`language-select ${className}`}>
      <i className="bi bi-globe2" aria-hidden="true" />
      <span className="visually-hidden">{t('Język')}</span>
      <select className="form-select form-select-sm" value={language} onChange={(e) => setLanguage(e.target.value)}>
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  )
}
