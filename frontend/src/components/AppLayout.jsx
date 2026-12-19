import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api/client'
import { usePatientTreatment } from '../hooks/useTreatment'
import { useAuth } from '../hooks/useAuth'
import Logo from './Logo'
import Loading from './Loading'
import InstallApp from './InstallApp'
import LumiWidget from './LumiWidget'
import NotificationsMenu from './NotificationsMenu'
import ProfileMenu from './ProfileMenu'
import { t } from '../i18n'

const MENU = {
  patient: [
    { to: '/patient', icon: 'grid-1x2', label: 'Pulpit', end: true },
    { to: '/patient/symptoms', icon: 'journal-medical', label: 'Dziennik objawów' },
    { to: '/patient/labs', icon: 'clipboard2-pulse', label: 'Wyniki badań' },
    { to: '/patient/photos', icon: 'camera', label: 'Zdjęcia skóry' },
    { to: '/patient/mood', icon: 'chat-heart', label: 'Samopoczucie' },
    { to: '/patient/pregnancy', icon: 'shield-plus', label: 'Program ciążowy', pregnancyOnly: true },
    { to: '/patient/messages', icon: 'chat-dots', label: 'Wiadomości', badge: 'messages' },
  ],
  doctor: [
    { to: '/doctor', icon: 'grid-1x2', label: 'Pulpit', end: true, badge: 'alerts' },
    { to: '/doctor/patients', icon: 'people', label: 'Pacjenci' },
    { to: '/doctor/messages', icon: 'chat-dots', label: 'Wiadomości', badge: 'messages' },
    { to: '/doctor/new', icon: 'plus-circle', label: 'Nowe leczenie' },
  ],
  admin: [
    { to: '/admin', icon: 'people', label: 'Użytkownicy', end: true, badge: 'pending' },
    { to: '/admin/stats', icon: 'bar-chart', label: 'Statystyki' },
    { to: '/admin/audit', icon: 'shield-check', label: 'Log audytowy' },
  ],
}

const COLLAPSE_KEY = 'rc-menu-collapsed'

function storedCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

export default function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(storedCollapsed)
  const [badges, setBadges] = useState({ alerts: 0, messages: 0, pending: 0 })
  const treatment = usePatientTreatment(user.role === 'patient')

  function toggleCollapsed() {
    setCollapsed((c) => {
      try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1') } catch {}
      return !c
    })
  }

  useEffect(() => {
    const refresh = () => {
      if (user.role === 'admin') {
        api.get('/users')
          .then((r) => setBadges((b) => ({ ...b, pending: r.data.filter((u) => u.approval_status === 'pending').length })))
          .catch(() => {})
        return
      }
      api.get('/messages/conversations')
        .then((r) => setBadges((b) => ({ ...b, messages: r.data.reduce((sum, c) => sum + c.unread, 0) })))
        .catch(() => {})
      if (user.role === 'doctor') {
        api.get('/alerts')
          .then((r) => setBadges((b) => ({ ...b, alerts: new Set(r.data.filter((a) => !a.read).map((a) => a.treatment_id)).size })))
          .catch(() => {})
      }
    }
    refresh()
    const timer = setInterval(refresh, 30000)
    window.addEventListener('rc:refresh-badges', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('rc:refresh-badges', refresh)
    }
  }, [user.role, pathname])

  const items = MENU[user.role].filter((item) => !item.pregnancyOnly || treatment?.pregnancy_prevention)

  return (
    <div className={`rc-shell ${collapsed ? 'collapsed' : ''}`}>
      <div className={`rc-backdrop ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />

      <aside className={`rc-sidebar ${open ? 'open' : ''}`} aria-label={t('Menu')}>
        <div className="rc-sidebar-head">
          <Logo />
          <button className="rc-collapse" onClick={toggleCollapsed}
            aria-label={collapsed ? t('Rozwiń menu') : t('Zwiń menu')} title={collapsed ? t('Rozwiń menu') : t('Zwiń menu')}>
            <i className="bi bi-chevron-left" />
          </button>
        </div>
        <nav>
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="rc-nav-link"
              title={collapsed ? t(item.label) : undefined} onClick={() => setOpen(false)}>
              <i className={`bi bi-${item.icon}`} />
              <span className="rc-nav-text">{t(item.label)}</span>
              {item.badge && badges[item.badge] > 0 && (
                <span className="badge rounded-pill text-bg-danger"
                  title={t({ alerts: 'Pacjenci z nowymi alertami', messages: 'Nieprzeczytane wiadomości',
                    pending: 'Lekarze czekający na zatwierdzenie' }[item.badge])}>
                  {badges[item.badge]}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="rc-sidebar-foot"><InstallApp className="btn btn-light btn-sm w-100" /></div>
      </aside>

      <main className="rc-main">
        <header className="rc-header">
          <div className="rc-header-start">
            <button className="rc-icon-btn" onClick={() => setOpen(true)} aria-label={t('Otwórz menu')}>
              <i className="bi bi-list" />
            </button>
            <Logo />
          </div>
          <div className="rc-header-end">
            <NotificationsMenu key={`n${pathname}`} userId={user.id} />
            <ProfileMenu key={`p${pathname}`} />
          </div>
        </header>
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
      <LumiWidget />
    </div>
  )
}
