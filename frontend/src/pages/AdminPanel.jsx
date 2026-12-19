import { useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import PageHeader from '../components/PageHeader'
import SubstitutionsCard from '../components/SubstitutionsCard'
import StatCard from '../components/StatCard'
import Loading from '../components/Loading'
import { useToast } from '../hooks/useToast'
import { apiError } from '../utils/errors'
import { formatDateTime } from '../utils/dates'
import { NIL_REGISTRY_URL } from '../utils/pwz'
import { t } from '../i18n'

const ROLE_BADGE = {
  admin: ['administrator', 'bg-danger-subtle text-danger-emphasis'],
  doctor: ['lekarz', 'bg-info-subtle text-info-emphasis'],
  patient: ['pacjent', 'bg-success-subtle text-success-emphasis'],
}

const EMPTY = { first_name: '', last_name: '', email: '', password: '', role: 'patient', doctor_id: '' }

export default function AdminPanel() {
  const { user: me } = useAuth()
  const notify = useToast()
  const [users, setUsers] = useState(null)
  const [links, setLinks] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [mfaResetFor, setMfaResetFor] = useState(null)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const load = () => {
    api.get('/users').then((r) => setUsers(r.data))
    api.get('/care-links').then((r) => setLinks(r.data))
  }
  useEffect(() => { load() }, [])

  async function createUser(e) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/users', {
        ...form, doctor_id: form.role === 'patient' && form.doctor_id ? Number(form.doctor_id) : null,
      })
      setForm(EMPTY)
      setShowForm(false)
      notify(t('Utworzono konto {email}. Wysłaliśmy e-mail z linkiem do ustawienia własnego hasła.', { email: form.email }))
      load()
    } catch (err) {
      notify(apiError(err, t('Nie udało się utworzyć konta (sprawdź e-mail i hasło min. 8 znaków)')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  async function toggle(u) {
    try {
      await api.patch(`/users/${u.id}/active`, null, { params: { active: !u.is_active } })
      notify(u.is_active ? t('Zablokowano konto {email}', { email: u.email }) : t('Odblokowano konto {email}', { email: u.email }))
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  function suggestPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    const random = crypto.getRandomValues(new Uint32Array(12))
    return Array.from(random, (n) => chars[n % chars.length]).join('')
  }

  async function reset(u) {
    try {
      await api.post(`/users/${u.id}/password`, { new_password: resetPassword })
      notify(t('Ustawiono nowe hasło dla {email}. Użytkownik dostał e-mail o zmianie (bez hasła) - samo hasło przekaż bezpiecznym kanałem.', { email: u.email }))
      setResetFor(null)
    } catch (err) {
      notify(apiError(err, t('Nie udało się zmienić hasła')), 'danger')
    }
  }

  async function resetTwoFactor(u) {
    try {
      await api.post(`/users/${u.id}/reset-2fa`)
      notify(t('Wyłączono logowanie dwuetapowe konta {email}. Użytkownik dostał e-mail z informacją.', { email: u.email }))
      setMfaResetFor(null)
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  async function decide(u, approve) {
    try {
      await api.post(`/users/${u.id}/${approve ? 'approve' : 'reject'}`)
      notify(approve ? t('Zatwierdzono konto: {name}', { name: `dr ${u.first_name} ${u.last_name}` }) : t('Odrzucono wniosek: {email}', { email: u.email }))
      load()
      window.dispatchEvent(new Event('rc:refresh-badges'))
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  async function openRegistry(u) {
    window.open(NIL_REGISTRY_URL, '_blank', 'noopener')
    try {
      await navigator.clipboard.writeText(u.license_number)
      notify(t('Skopiowano numer PWZ {number} - wklej go w wyszukiwarkę rejestru', { number: u.license_number }))
    } catch {
      notify(t('Wyszukaj w rejestrze numer PWZ {number}', { number: u.license_number }))
    }
  }

  async function assign(patient, doctorId) {
    try {
      await api.post('/care-links', { doctor_id: Number(doctorId), patient_id: patient.id })
      notify(t('Przypisano lekarza pacjentowi {name}', { name: `${patient.first_name} ${patient.last_name}` }))
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  async function unassign(patient, doctor) {
    try {
      await api.delete('/care-links', { params: { doctor_id: doctor.id, patient_id: patient.id } })
      notify(t('Odpięto pacjenta od: {name}', { name: `dr ${doctor.first_name} ${doctor.last_name}` }))
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  if (users === null) return <Loading />
  const count = (role) => users.filter((u) => u.role === role).length
  const doctors = users.filter((u) => u.role === 'doctor' && u.is_active && u.approval_status === 'approved')
  const pending = users.filter((u) => u.approval_status === 'pending')
  const doctorsOf = (patientId) => links.filter((l) => l.patient_id === patientId)
    .map((l) => users.find((u) => u.id === l.doctor_id)).filter(Boolean)

  return (
    <>
      <PageHeader title={t('Użytkownicy')} subtitle={t('Zarządzanie kontami w systemie.')}>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          <i className={`bi ${showForm ? 'bi-x-lg' : 'bi-person-plus'} me-1`} />{showForm ? t('Zamknij') : t('Nowe konto')}
        </button>
      </PageHeader>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3"><StatCard icon="people" label={t('Wszystkie konta')} value={users.length} /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon="person-heart" tone="accent" label={t('Pacjenci')} value={count('patient')} /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon="heart-pulse" tone="info" label={t('Lekarze')} value={count('doctor')} /></div>
        <div className="col-sm-6 col-xl-3"><StatCard icon="lock" tone="danger" label={t('Zablokowane')} value={users.filter((u) => !u.is_active).length} /></div>
      </div>

      {pending.length > 0 && (
        <div className="rc-card mb-4 pending-card">
          <div className="rc-card-title"><i className="bi bi-hourglass-split" />{t('Lekarze czekający na zatwierdzenie ({count})', { count: pending.length })}</div>
          <p className="small text-muted">
            {t('Sprawdź numer prawa wykonywania zawodu w rejestrze lekarzy (Naczelna Izba Lekarska), zanim zatwierdzisz konto.')}
          </p>
          <div className="d-flex flex-column gap-2">
            {pending.map((u) => (
              <div key={u.id} className="invite-row flex-wrap">
                <div className="flex-grow-1">
                  <div className="fw-semibold">{u.first_name} {u.last_name}</div>
                  <div className="small text-muted">
                    {u.email} · PWZ <span className="font-monospace">{u.license_number}</span>
                    <span className="text-success" title={t('Cyfra kontrolna numeru jest poprawna')}> <i className="bi bi-check-circle" /></span>
                    {u.created_at && ` · ${t('zgłoszenie {date}', { date: formatDateTime(u.created_at) })}`}
                    {!u.email_verified && <span className="text-warning-emphasis"> · {t('e-mail niepotwierdzony')}</span>}
                  </div>
                </div>
                <div className="d-flex gap-1 flex-wrap">
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => openRegistry(u)}
                    title={t('Otwiera Centralny Rejestr Lekarzy i kopiuje numer PWZ')}>
                    <i className="bi bi-search me-1" />{t('Sprawdź w rejestrze NIL')}
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => decide(u, true)}>
                    <i className="bi bi-check-lg me-1" />{t('Zatwierdź')}
                  </button>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => decide(u, false)}>{t('Odrzuć')}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <div className="rc-card mb-4">
          <div className="rc-card-title"><i className="bi bi-person-plus" />{t('Nowe konto')}</div>
          <p className="small text-muted">
            {t('Użytkownik dostanie e-mail z linkiem do ustawienia własnego hasła. Jeśli zaloguje się hasłem tymczasowym, aplikacja poprosi go o zmianę hasła.')}
          </p>
          <form onSubmit={createUser} className="row g-3">
            <div className="col-md-6 col-xl-2">
              <label className="form-label">{t('Imię')}</label>
              <input className="form-control" required value={form.first_name} onChange={set('first_name')} />
            </div>
            <div className="col-md-6 col-xl-2">
              <label className="form-label">{t('Nazwisko')}</label>
              <input className="form-control" required value={form.last_name} onChange={set('last_name')} />
            </div>
            <div className="col-md-6 col-xl-3">
              <label className="form-label">{t('E-mail')}</label>
              <input className="form-control" type="email" required value={form.email} onChange={set('email')} />
            </div>
            <div className="col-md-6 col-xl-2">
              <label className="form-label">{t('Hasło tymczasowe')}</label>
              <div className="input-group">
                <input className="form-control" required minLength={8} value={form.password} onChange={set('password')} />
                <button type="button" className="btn btn-outline-secondary" title={t('Wygeneruj')}
                  onClick={() => setForm({ ...form, password: suggestPassword() })}><i className="bi bi-shuffle" /></button>
              </div>
            </div>
            <div className="col-md-6 col-xl-2">
              <label className="form-label">{t('Rola')}</label>
              <select className="form-select" value={form.role} onChange={set('role')}>
                <option value="patient">{t('pacjent')}</option>
                <option value="doctor">{t('lekarz')}</option>
                <option value="admin">{t('administrator')}</option>
              </select>
            </div>
            {form.role === 'patient' && (
              <div className="col-md-6 col-xl-3">
                <label className="form-label">{t('Lekarz prowadzący')}</label>
                <select className="form-select" value={form.doctor_id} onChange={set('doctor_id')}>
                  <option value="">{t('bez lekarza (dołączy kodem)')}</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>dr {d.first_name} {d.last_name}</option>)}
                </select>
              </div>
            )}
            <div className="col-md-6 col-xl-2 d-flex align-items-end">
              <button className="btn btn-primary w-100" disabled={saving}><i className="bi bi-plus-lg me-1" />{t('Utwórz konto')}</button>
            </div>
          </form>
        </div>
      )}

      <div className="rc-card">
        <div className="table-responsive">
          <table className="table align-middle">
            <thead><tr><th>{t('Użytkownik')}</th><th>{t('E-mail')}</th><th>{t('Rola')}</th><th>{t('Lekarz')}</th><th>{t('Status')}</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="fw-semibold">{u.first_name} {u.last_name}</td>
                  <td className="text-muted">{u.email}</td>
                  <td>
                    <span className={`badge rounded-pill ${ROLE_BADGE[u.role][1]}`}>{t(ROLE_BADGE[u.role][0])}</span>
                    {u.approval_status === 'pending' && <span className="badge rounded-pill text-bg-warning ms-1">{t('oczekuje')}</span>}
                    {u.totp_enabled && (
                      <span className="badge rounded-pill text-bg-light border ms-1" title={t('Logowanie dwuetapowe włączone')}>
                        <i className="bi bi-shield-check me-1" />2FA
                      </span>
                    )}
                    {u.approval_status === 'rejected' && (
                      <button className="badge rounded-pill text-bg-secondary ms-1 border-0" title={t('Zatwierdź mimo to')}
                        onClick={() => decide(u, true)}>{t('odrzucony')}</button>
                    )}
                  </td>
                  <td>
                    {u.role === 'patient' && (
                      <div className="d-flex flex-wrap gap-1 align-items-center">
                        {doctorsOf(u.id).map((d) => (
                          <span key={d.id} className="doctor-chip">
                            dr {d.last_name}
                            <button type="button" title={t('Odepnij')} onClick={() => unassign(u, d)}><i className="bi bi-x" /></button>
                          </span>
                        ))}
                        {doctors.some((d) => !doctorsOf(u.id).includes(d)) && (
                          <select className="form-select form-select-sm doctor-add" value="" aria-label={t('Przypisz lekarza')}
                            onChange={(e) => e.target.value && assign(u, e.target.value)}>
                            <option value="">{t('+ przypisz')}</option>
                            {doctors.filter((d) => !doctorsOf(u.id).includes(d)).map((d) => (
                              <option key={d.id} value={d.id}>dr {d.first_name} {d.last_name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    {u.is_active
                      ? <span className="text-success"><i className="bi bi-circle-fill small me-1" />{t('aktywne')}</span>
                      : <span className="text-danger"><i className="bi bi-lock-fill me-1" />{t('zablokowane')}</span>}
                  </td>
                  <td className="text-end">
                    {u.id !== me.id && (resetFor === u.id ? (
                      <div className="d-flex gap-1 justify-content-end">
                        <input className="form-control form-control-sm" style={{ maxWidth: 170 }} value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)} aria-label={t('Nowe hasło')} />
                        <button className="btn btn-primary btn-sm" disabled={resetPassword.length < 8}
                          onClick={() => reset(u)}>{t('Ustaw')}</button>
                        <button className="btn btn-light btn-sm" onClick={() => setResetFor(null)}>{t('Anuluj')}</button>
                      </div>
                    ) : mfaResetFor === u.id ? (
                      <div className="d-flex gap-1 justify-content-end align-items-center">
                        <span className="small text-muted me-1">{t('Wyłączyć 2FA?')}</span>
                        <button className="btn btn-danger btn-sm" onClick={() => resetTwoFactor(u)}>{t('Wyłącz')}</button>
                        <button className="btn btn-light btn-sm" onClick={() => setMfaResetFor(null)}>{t('Anuluj')}</button>
                      </div>
                    ) : (
                      <div className="d-flex gap-1 justify-content-end">
                        {u.totp_enabled && (
                          <button className="btn btn-sm btn-outline-secondary" onClick={() => setMfaResetFor(u.id)}
                            title={t('Wyłącz logowanie dwuetapowe (np. użytkownik zgubił telefon)')}>
                            <i className="bi bi-phone" />
                          </button>
                        )}
                        <button className="btn btn-sm btn-outline-secondary" title={t('Ustaw nowe hasło')}
                          onClick={() => { setResetFor(u.id); setResetPassword(suggestPassword()) }}>
                          <i className="bi bi-key" />
                        </button>
                        <button className={`btn btn-sm ${u.is_active ? 'btn-outline-danger' : 'btn-outline-primary'}`}
                          onClick={() => toggle(u)}>
                          {u.is_active ? t('Zablokuj') : t('Odblokuj')}
                        </button>
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4"><SubstitutionsCard /></div>
    </>
  )
}
