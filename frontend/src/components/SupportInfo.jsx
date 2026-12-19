import { t } from '../i18n'

export default function SupportInfo() {
  return (
    <div className="alert alert-warning mb-0">
      <div className="fw-semibold mb-1"><i className="bi bi-heart me-2" />{t('Warto porozmawiać o samopoczuciu')}</div>
      <p className="mb-2">
        {t('Leczenie izotretynoiną może czasem wpływać na nastrój. Twój lekarz zobaczy ten wynik - nie przerywaj leczenia na własną rękę, tylko omów to z nim jak najszybciej.')}
      </p>
      <p className="mb-0 small">
        {t('Jeśli masz myśli o zrobieniu sobie krzywdy, nie czekaj: zadzwoń pod 112 albo na Kryzysowy Telefon Zaufania 116 123. Całodobowe Centrum Wsparcia: 800 70 2222.')}
      </p>
    </div>
  )
}
