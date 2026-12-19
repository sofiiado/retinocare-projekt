import Logo from './Logo'
import LanguageSelect from './LanguageSelect'
import { t } from '../i18n'

const YEAR = new Date().getFullYear()

export default function AuthLayout({ children }) {
  return (
    <div className="auth-wrap">
      <div className="auth-aside">
        <Logo />
        <div>
          <h2 className="mb-4">{t('Leczenie retinoidami pod stałą kontrolą')}</h2>
          <ul className="list-unstyled">
            <li><i className="bi bi-check2-circle me-2" />{t('Dziennik objawów z wykresem postępów')}</li>
            <li><i className="bi bi-check2-circle me-2" />{t('Wyniki badań z zaznaczoną normą')}</li>
            <li><i className="bi bi-check2-circle me-2" />{t('Lekarz widzi Twoje postępy na bieżąco')}</li>
          </ul>
        </div>
        <small className="opacity-75">© {YEAR} RetinoCare · <a href="/privacy" className="text-reset">{t('Polityka prywatności')}</a></small>
      </div>
      <div className="auth-form">
        <div className="auth-card">
          {children}
          <div className="text-center mt-4"><LanguageSelect /></div>
        </div>
      </div>
    </div>
  )
}
