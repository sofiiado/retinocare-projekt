import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import PageHeader from '../components/PageHeader'
import SubstitutionsCard from '../components/SubstitutionsCard'
import EmptyState from '../components/EmptyState'
import Loading from '../components/Loading'
import { useToast } from '../hooks/useToast'
import { formatDate } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const STATUS = {
  active: ['aktywny', 'bg-success-subtle text-success-emphasis'],
  used: ['wykorzystany', 'bg-secondary-subtle text-secondary-emphasis'],
  expired: ['wygasł', 'bg-warning-subtle text-warning-emphasis'],
  revoked: ['anulowany', 'bg-secondary-subtle text-secondary-emphasis'],
}

export default function DoctorPatients() {
  const notify = useToast()
  const [patients, setPatients] = useState(null)
  const [treatments, setTreatments] = useState([])
  const [invites, setInvites] = useState([])
  const [form, setForm] = useState({ note: '', email: '' })
  const [saving, setSaving] = useState(false)
  const [fresh, setFresh] = useState(null)

  const load = () => {
    api.get('/users/patients').then((r) => setPatients(r.data))
    api.get('/treatments').then((r) => setTreatments(r.data))
    api.get('/invites').then((r) => setInvites(r.data))
  }
  useEffect(load, [])

  async function createCode(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post('/invites', { note: form.note || null, email: form.email || null })
      setFresh(res.data)
      setForm({ note: '', email: '' })
      notify(form.email ? t('Wysłano zaproszenie na {email}', { email: form.email }) : t('Utworzono kod zaproszenia'))
      load()
    } catch (err) {
      notify(apiError(err, t('Nie udało się utworzyć kodu')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  async function copy(code) {
    try {
      await navigator.clipboard.writeText(code)
      notify(t('Skopiowano kod {code}', { code }))
    } catch {
      notify(t('Nie udało się skopiować - zaznacz kod i skopiuj ręcznie'), 'danger')
    }
  }

  async function revoke(invite) {
    try {
      await api.delete(`/invites/${invite.id}`)
      if (fresh?.id === invite.id) setFresh(null)
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  if (patients === null) return <Loading />
  const linked = patients.filter((p) => p.linked)
  const covered = patients.filter((p) => p.substitute_for)
  const activeOf = (id) => treatments.find((tr) => tr.patient_id === id && tr.status === 'active')

  return (
    <>
      <PageHeader title={t('Pacjenci')} subtitle={t('Twoi pacjenci i kody zaproszeń dla nowych osób.')} />
      <div className="row g-4">
        <div className="col-xl-5">
          <SubstitutionsCard />
          <div className="rc-card mb-4">
            <div className="rc-card-title"><i className="bi bi-person-plus" />{t('Zaproś pacjenta')}</div>
            <p className="small text-muted">
              {t('Pacjent wpisuje kod przy rejestracji albo w „Moim koncie”. Kod jest jednorazowy i ważny 7 dni. Podaj e-mail, a wyślemy zaproszenie z linkiem do rejestracji.')}
            </p>
            <form onSubmit={createCode} className="row g-2">
              <div className="col-12">
                <input className="form-control" placeholder={t('Dla kogo (opcjonalnie), np. Jan Kowalski')} maxLength={100}
                  value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </div>
              <div className="col-12">
                <input className="form-control" type="email" placeholder={t('E-mail pacjenta (opcjonalnie)')}
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-12">
                <button className="btn btn-primary" disabled={saving}>
                  <i className="bi bi-key me-1" />{form.email ? t('Utwórz i wyślij e-mail') : t('Utwórz kod')}
                </button>
              </div>
            </form>
            {fresh && (
              <div className="invite-fresh mt-3">
                <div className="small text-muted">{t('Nowy kod')}{fresh.note ? ` · ${fresh.note}` : ''}</div>
                <div className="d-flex align-items-center gap-2">
                  <span className="invite-code">{fresh.code}</span>
                  <button className="btn btn-sm btn-outline-primary" onClick={() => copy(fresh.code)}>
                    <i className="bi bi-clipboard me-1" />{t('Kopiuj')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-ticket-perforated" />{t('Kody zaproszeń')}</div>
            {invites.length === 0 ? (
              <p className="text-muted small mb-0">{t('Nie utworzono jeszcze żadnego kodu.')}</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {invites.map((i) => (
                  <div key={i.id} className="invite-row">
                    <div className="flex-grow-1">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="font-monospace fw-semibold">{i.code}</span>
                        <span className={`badge rounded-pill ${STATUS[i.status][1]}`}>{t(STATUS[i.status][0])}</span>
                      </div>
                      <div className="small text-muted">
                        {i.status === 'used' ? t('Wykorzystał(a): {name}', { name: i.used_by_name }) : (i.note || i.email || t('bez opisu'))}
                        {i.status === 'active' && ` · ${t('ważny do {date}', { date: formatDate(i.expires_at.slice(0, 10)) })}`}
                      </div>
                    </div>
                    {i.status === 'active' && (
                      <div className="d-flex gap-1">
                        <button className="btn btn-sm btn-light" title={t('Kopiuj')} onClick={() => copy(i.code)}>
                          <i className="bi bi-clipboard" />
                        </button>
                        <button className="btn btn-sm btn-light text-danger" title={t('Anuluj kod')} onClick={() => revoke(i)}>
                          <i className="bi bi-x-lg" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-xl-7">
          {covered.length > 0 && (
            <div className="rc-card mb-4">
              <div className="rc-card-title"><i className="bi bi-arrow-left-right" />{t('Pacjenci w zastępstwie ({count})', { count: covered.length })}</div>
              <div className="d-flex flex-column gap-1">
                {covered.map((p) => {
                  const active = activeOf(p.id)
                  return (
                    <div key={p.id} className="substitution-row">
                      <div className="flex-grow-1">
                        <div className="fw-semibold">{p.first_name} {p.last_name}</div>
                        <div className="small text-muted">{t('lekarz prowadzący: {name}', { name: p.substitute_for })}</div>
                      </div>
                      {active && <Link to={`/doctor/treatments/${active.id}`} className="btn btn-sm btn-outline-primary">{t('Otwórz')}</Link>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          <div className="rc-card">
            <div className="rc-card-title"><i className="bi bi-people" />{t('Moi pacjenci ({count})', { count: linked.length })}</div>
            {linked.length === 0 ? (
              <EmptyState icon="person-plus" title={t('Nie masz jeszcze pacjentów')}>
                {t('Utwórz kod zaproszenia i przekaż go pacjentowi.')}
              </EmptyState>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead><tr><th>{t('Pacjent')}</th><th>{t('Leczenie')}</th><th></th></tr></thead>
                  <tbody>
                    {linked.map((p) => {
                      const active = activeOf(p.id)
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="fw-semibold">{p.first_name} {p.last_name}</div>
                            <div className="small text-muted">{p.email}</div>
                          </td>
                          <td>
                            {active
                              ? <span className="badge rounded-pill bg-success-subtle text-success-emphasis">{t('aktywne')}</span>
                              : <span className="small text-muted">{t('brak aktywnego')}</span>}
                          </td>
                          <td className="text-end">
                            {active ? (
                              <Link to={`/doctor/treatments/${active.id}`} className="btn btn-sm btn-outline-primary">{t('Otwórz')}</Link>
                            ) : (
                              <Link to={`/doctor/new?patient=${p.id}`} className="btn btn-sm btn-primary text-nowrap">
                                <i className="bi bi-plus-lg me-1" />{t('Nowe leczenie')}
                              </Link>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
