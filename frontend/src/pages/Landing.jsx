import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import InstallApp from '../components/InstallApp'
import LanguageSelect from '../components/LanguageSelect'
import { t } from '../i18n'

const YEAR = new Date().getFullYear()

const FEATURES = [
  { icon: 'journal-medical', title: 'Dziennik objawów', text: 'Codziennie zapisujesz suchość skóry, ust czy bóle stawów i oceniasz ich nasilenie w skali 1-5.' },
  { icon: 'graph-up-arrow', title: 'Postępy na wykresie', text: 'Widzisz, jak zmieniają się objawy w trakcie kuracji i ile dni leczenia już za Tobą.' },
  { icon: 'clipboard2-pulse', title: 'Wyniki badań', text: 'Lekarz dodaje wyniki próby wątrobowej i lipidogramu, a wartości poza normą są od razu oznaczone.' },
  { icon: 'shield-lock', title: 'Bezpieczeństwo danych', text: 'Dostęp tylko po zalogowaniu, uprawnienia zależne od roli i log wszystkich operacji.' },
]

export default function Landing() {
  return (
    <div className="bg-white min-vh-100">
      <div className="container">
        <nav className="landing-nav">
          <Logo />
          <div className="d-flex gap-2 align-items-center">
            <LanguageSelect />
            <Link to="/login" className="btn btn-outline-primary">{t('Zaloguj się')}</Link>
            <Link to="/register" className="btn btn-primary d-none d-sm-inline-block">{t('Załóż konto')}</Link>
          </div>
        </nav>

        <section className="hero row align-items-center g-5">
          <div className="col-lg-6">
            <span className="badge rounded-pill bg-success-subtle text-success-emphasis mb-3 px-3 py-2">
              <i className="bi bi-stars me-1" />{t('Opieka nad pacjentem w leczeniu retinoidami')}
            </span>
            <h1 className="mb-3">{t('Kuracja pod kontrolą,')} <span>{t('krok po kroku')}</span></h1>
            <p className="lead mb-4">
              {t('RetinoCare łączy pacjenta i lekarza dermatologa. Pacjent prowadzi dziennik objawów, lekarz widzi postępy i wyniki badań w jednym miejscu.')}
            </p>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/register" className="btn btn-primary btn-lg"><i className="bi bi-person-plus me-2" />{t('Załóż konto pacjenta')}</Link>
              <Link to="/login" className="btn btn-outline-secondary btn-lg">{t('Mam już konto')}</Link>
              <InstallApp className="btn btn-outline-primary btn-lg" />
            </div>
          </div>
          <div className="col-lg-6">
            <div className="hero-visual">
              <div className="rc-card mb-3">
                <div className="d-flex justify-content-between small mb-2">
                  <span className="fw-semibold">{t('Izotretynoina')}, 20 mg</span>
                  <span className="text-muted">{t('dzień 34 z 120')}</span>
                </div>
                <div className="progress" style={{ height: 10 }}><div className="progress-bar" style={{ width: '28%' }} /></div>
              </div>
              <div className="row g-3">
                <div className="col-6">
                  <div className="rc-card">
                    <div className="stat-label">{t('Sucha skóra')}</div>
                    <div className="stat-value">2 / 5</div>
                    <div className="stat-hint text-success"><i className="bi bi-arrow-down" /> {t('mniej niż tydzień temu')}</div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="rc-card">
                    <div className="stat-label">ALT</div>
                    <div className="stat-value">28 U/l</div>
                    <div className="stat-hint text-success"><i className="bi bi-check2" /> {t('w normie')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-5">
          <div className="row g-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="col-md-6 col-lg-3">
                <div className="feature-icon"><i className={`bi bi-${f.icon}`} /></div>
                <h5>{t(f.title)}</h5>
                <p className="text-muted">{t(f.text)}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="landing-footer d-flex flex-wrap justify-content-between gap-2">
          <span>© {YEAR} RetinoCare</span>
          <span>{t('Aplikacja nie zastępuje konsultacji lekarskiej.')} <Link to="/privacy">{t('Polityka prywatności')}</Link></span>
        </footer>
      </div>
    </div>
  )
}
