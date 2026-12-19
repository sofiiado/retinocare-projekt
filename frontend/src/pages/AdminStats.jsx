import { useEffect, useState } from 'react'
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import api from '../api/client'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import Loading from '../components/Loading'
import { formatShortDate } from '../utils/dates'
import { chartPalette } from '../utils/chartColors'
import { useTheme } from '../hooks/useTheme'
import { t } from '../i18n'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)

const percent = (value) => (value === null || value === undefined ? '-' : `${Math.round(value * 100)}%`)

function Row({ label, value, warn }) {
  return (
    <div className="d-flex justify-content-between py-1 border-bottom stats-row">
      <span className="text-muted">{label}</span>
      <span className={`fw-semibold ${warn && value > 0 ? 'text-danger' : ''}`}>{value}</span>
    </div>
  )
}

export default function AdminStats() {
  const { theme } = useTheme()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    api.get('/admin/stats').then((r) => setStats(r.data))
  }, [])

  if (stats === null) return <Loading />
  const { users, treatments, activity, registrations } = stats
  const chart = {
    labels: registrations.map((r) => formatShortDate(r.week_start)),
    datasets: [{ label: t('Nowe konta'), data: registrations.map((r) => r.count), backgroundColor: chartPalette(theme).bar, borderRadius: 6 }],
  }
  const options = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { title: (items) => t('Tydzień od {date}', { date: items[0].label }) } },
    },
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
  }

  return (
    <>
      <PageHeader title={t('Statystyki')} subtitle={t('Liczby zbiorcze - bez danych konkretnych pacjentów.')} />
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="activity" tone="info" label={t('Aktywne leczenia')} value={treatments.active}
            hint={t('{count} zakończonych', { count: treatments.finished })} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="exclamation-triangle" tone={treatments.with_alerts ? 'danger' : 'primary'} label={t('Leczenia z alertami')}
            value={treatments.with_alerts} hint={treatments.active ? t('{percent} aktywnych', { percent: percent(treatments.with_alerts / treatments.active) }) : ''} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="capsule-pill" tone="accent" label={t('Średnia regularność leku')} value={percent(treatments.avg_adherence)}
            hint={t('{count} pacjentów prowadzi dziennik leku', { count: treatments.with_dose_diary })} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="person-check" label={t('Aktywni w 7 dni')} value={activity.active_users}
            hint={t('{count} logowań', { count: activity.logins })} />
        </div>
      </div>

      <div className="row g-4">
        <div className="col-xl-7">
          <div className="rc-card h-100">
            <div className="rc-card-title"><i className="bi bi-bar-chart" />{t('Nowe konta w ostatnich 12 tygodniach')}</div>
            <div style={{ height: 260 }}><Bar key={theme} data={chart} options={options} /></div>
          </div>
        </div>
        <div className="col-xl-5">
          <div className="rc-card mb-4">
            <div className="rc-card-title"><i className="bi bi-people" />{t('Użytkownicy')}</div>
            <Row label={t('Pacjenci')} value={users.patient} />
            <Row label={t('Lekarze')} value={users.doctor} />
            <Row label={t('Administratorzy')} value={users.admin} />
            <Row label={t('Lekarze czekający na zatwierdzenie')} value={users.pending_doctors} warn />
            <Row label={t('Pacjenci bez lekarza')} value={users.patients_without_doctor} warn />
            <Row label={t('Niepotwierdzone adresy e-mail')} value={users.unverified} />
            <Row label={t('Zablokowane konta')} value={users.blocked} />
          </div>
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-calendar-week" />{t('Ostatnie 7 dni')}</div>
            <Row label={t('Wpisy w dzienniku objawów')} value={activity.symptom_entries} />
            <Row label={t('Wpisy w dzienniku leku')} value={activity.dose_entries} />
            <Row label={t('Wiadomości')} value={activity.messages} />
            <Row label={t('Wysłane przypomnienia e-mail')} value={activity.reminders_sent} />
            <Row label={t('Nieudane logowania')} value={activity.failed_logins} warn />
            <Row label={t('Zaplanowane wizyty (od dziś)')} value={activity.visits_planned} />
          </div>
        </div>
      </div>
    </>
  )
}
