import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import EmptyState from '../components/EmptyState'
import Loading from '../components/Loading'
import AlertList from '../components/AlertList'
import UpcomingVisits from '../components/UpcomingVisits'
import TreatmentProgress from '../components/TreatmentProgress'
import { formatDate } from '../utils/dates'
import { STATUS_LABEL } from '../utils/treatment'
import { ALERT_ICON, ALERT_TYPE_LABEL } from '../utils/alerts'
import { t, ts } from '../i18n'
import LumiMascot from '../components/LumiMascot'
import { useLumi } from '../hooks/useLumi'
import { hintText, openLumi } from '../utils/lumi'

export default function DoctorPanel() {
  const { user } = useAuth()
  const [patients, setPatients] = useState([])
  const [treatments, setTreatments] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [query, setQuery] = useState('')
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const lumi = useLumi()

  useEffect(() => {
    api.get('/users/patients').then((r) => setPatients(r.data))
    api.get('/treatments').then((r) => setTreatments(r.data))
    api.get('/alerts').then((r) => setAlerts(r.data))
  }, [])

  const patientOf = (id) => patients.find((p) => p.id === id)
  const nameOf = (id) => {
    const p = patientOf(id)
    return p ? `${p.first_name} ${p.last_name}` : t('Pacjent #{id}', { id })
  }
  const alertsOf = (treatmentId) => alerts.filter((a) => a.treatment_id === treatmentId)
  const unread = alerts.filter((a) => !a.read).length

  const markAllRead = async () => {
    await api.post('/alerts/read', {})
    setAlerts((list) => list.map((a) => ({ ...a, read: true })))
    window.dispatchEvent(new Event('rc:refresh-badges'))
  }

  if (treatments === null) return <Loading />

  const active = treatments.filter((tr) => tr.status === 'active')
  const flagged = new Set(alerts.map((a) => a.treatment_id))
  const q = query.trim().toLowerCase()
  const visible = treatments.filter((tr) =>
    (!q || `${nameOf(tr.patient_id)} ${tr.drug_name}`.toLowerCase().includes(q))
    && (!onlyAlerts || flagged.has(tr.id)))

  return (
    <>
      <PageHeader title={t('Dzień dobry, dr {name}', { name: user.last_name })} subtitle={t('Przegląd Twoich pacjentów.')} />

      {lumi && (
        <div className="rc-lumi-strip mb-4">
          <LumiMascot size={58} mood="wink" />
          <div className="flex-grow-1">
            <strong>{t('Lumi · podsumowanie dnia')}</strong>
            <div>{lumi.hints.map((h) => hintText(h).text).join(' ')}</div>
          </div>
          <button type="button" className="btn btn-sm btn-ink d-none d-md-inline-block" onClick={openLumi}>{t('Zapytaj Lumi')}</button>
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="people" label={t('Pacjenci pod opieką')} value={new Set(treatments.map((tr) => tr.patient_id)).size} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="activity" tone="info" label={t('Aktywne leczenia')} value={active.length} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="exclamation-triangle" tone={flagged.size ? 'danger' : 'primary'} label={t('Wymaga uwagi')}
            value={flagged.size} hint={t('{count} alertów, w tym {urgent} pilnych', { count: alerts.length, urgent: alerts.filter((a) => a.level === 'high').length })
              + (unread ? ` · ${t('{count} nowych', { count: unread })}` : '')} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard icon="pencil-square" tone="accent" label={t('Wizyty do uzupełnienia')} value={lumi?.facts.visits_to_complete ?? '-'}
            hint={t('Zakończone leczenia: {count}', { count: treatments.length - active.length })} />
        </div>
      </div>

      <div className="row g-4">
        <div className="col-xxl-5 order-xxl-2">
          <div className="rc-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div className="rc-card-title mb-0"><i className="bi bi-bell" />{t('Wymaga uwagi')}</div>
              {unread > 0 && (
                <button className="btn btn-sm btn-outline-secondary text-nowrap" onClick={markAllRead}>
                  <i className="bi bi-check2-all me-1" />{t('Oznacz wszystkie jako przeczytane')}
                </button>
              )}
            </div>
            <AlertList alerts={alerts} />
          </div>
          <div className="mt-4"><UpcomingVisits /></div>
        </div>

        <div className="col-xxl-7">
          <div className="rc-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div className="rc-card-title mb-0"><i className="bi bi-person-lines-fill" />{t('Moi pacjenci')}</div>
              {treatments.length > 0 && (
                <div className="d-flex gap-2 align-items-center">
                  <button className={`btn btn-sm text-nowrap ${onlyAlerts ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setOnlyAlerts(!onlyAlerts)}>
                    <i className="bi bi-funnel me-1" />{t('Z alertami')}
                  </button>
                  <input className="form-control form-control-sm" style={{ maxWidth: 220 }} placeholder={t('Szukaj…')}
                    value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
              )}
            </div>
            {treatments.length === 0 ? (
              <EmptyState icon="person-plus" title={t('Nie masz jeszcze pacjentów')}
                action={<Link to="/doctor/new" className="btn btn-primary">{t('Utwórz pierwsze leczenie')}</Link>}>
                {t('Utwórz plan leczenia, aby pacjent mógł prowadzić dziennik objawów.')}
              </EmptyState>
            ) : visible.length === 0 ? (
              <EmptyState icon="search" title={t('Brak wyników')}>{t('Żaden pacjent nie pasuje do wybranych filtrów.')}</EmptyState>
            ) : (
              visible.map((item) => {
                const p = patientOf(item.patient_id)
                return (
                  <Link key={item.id} to={`/doctor/treatments/${item.id}`} className="patient-row">
                    <div className="rc-avatar">{p ? `${p.first_name[0]}${p.last_name[0]}` : '?'}</div>
                    <div className="flex-grow-1">
                      <div className="fw-semibold">
                        {nameOf(item.patient_id)}
                        {alertsOf(item.id).map((a, i) => (
                          <i key={i} className={`bi bi-${ALERT_ICON[a.type]} alert-dot level-${a.level} ms-2`}
                            title={`${t(ALERT_TYPE_LABEL[a.type])}: ${ts(a.message)}`} />
                        ))}
                      </div>
                      <div className="small text-muted">
                        {t('{drug}, {dose} mg/dobę · od {date}', { drug: ts(item.drug_name), dose: item.daily_dose_mg, date: formatDate(item.start_date) })}
                      </div>
                    </div>
                    <div className="d-none d-md-block"><TreatmentProgress treatment={item} compact /></div>
                    {item.doctor_id !== user.id && (
                      <span className="badge rounded-pill bg-info-subtle text-info-emphasis">{t('zastępstwo')}</span>
                    )}
                    <span className={`badge rounded-pill ${item.status === 'active' ? 'bg-success-subtle text-success-emphasis' : 'text-bg-light'}`}>
                      {t(STATUS_LABEL[item.status] ?? item.status)}
                    </span>
                    <i className="bi bi-chevron-right text-muted" />
                  </Link>
                )
              })
            )}
          </div>
        </div>
      </div>
    </>
  )
}
