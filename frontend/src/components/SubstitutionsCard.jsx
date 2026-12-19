import { useCallback, useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { addDays, formatDate, today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const EMPTY = { doctor_id: '', substitute_id: '', start_date: today(), end_date: addDays(today(), 13), note: '' }

export default function SubstitutionsCard() {
  const { user } = useAuth()
  const notify = useToast()
  const isAdmin = user.role === 'admin'
  const [items, setItems] = useState(null)
  const [doctors, setDoctors] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const load = useCallback(() => api.get('/substitutions').then((r) => setItems(r.data)).catch(() => setItems([])), [])
  useEffect(() => {
    load()
    api.get('/substitutions/candidates').then((r) => setDoctors(r.data)).catch(() => {})
  }, [load])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.post('/substitutions', {
        substitute_id: Number(form.substitute_id), start_date: form.start_date, end_date: form.end_date,
        note: form.note || null, doctor_id: isAdmin ? Number(form.doctor_id) : null,
      })
      notify(t('Zaplanowano zastępstwo. Lekarz zastępujący i pacjenci dostali e-mail.'))
      setForm(EMPTY)
      setOpen(false)
      load()
    } catch (err) {
      notify(apiError(err, t('Nie udało się zaplanować zastępstwa')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  async function cancel(item) {
    try {
      await api.delete(`/substitutions/${item.id}`)
      notify(t('Odwołano zastępstwo - dostęp lekarza zastępującego zakończył się'))
      load()
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  if (items === null) return null
  const period = (s) => `${formatDate(s.start_date)} - ${formatDate(s.end_date)}`

  return (
    <div className="rc-card mb-4">
      <div className="rc-card-title"><i className="bi bi-arrow-left-right" />{isAdmin ? t('Zastępstwa lekarzy') : t('Urlop i zastępstwo')}</div>
      {items.length === 0 && !open && (
        <p className="small text-muted">
          {isAdmin
            ? t('Brak trwających i zaplanowanych zastępstw.')
            : t('Na czas urlopu możesz przekazać swoich pacjentów innemu lekarzowi. Po ostatnim dniu dostęp wraca automatycznie tylko do Ciebie.')}
        </p>
      )}
      <div className="d-flex flex-column gap-2 mb-2">
        {items.map((s) => {
          const mine = s.doctor.id === user.id
          return (
            <div key={s.id} className="substitution-row">
              <div className="flex-grow-1">
                <div className="fw-semibold">
                  {isAdmin ? t('Nieobecny(-a): {doctor} · zastępca: {substitute}', { doctor: s.doctor.name, substitute: s.substitute.name })
                    : mine ? t('Twój zastępca: {name}', { name: s.substitute.name }) : t('W zastępstwie - lekarz nieobecny: {name}', { name: s.doctor.name })}
                </div>
                <div className="small text-muted">
                  {period(s)} · {t('aktywnych leczeń: {count}', { count: s.patients })}{s.note ? ` · ${s.note}` : ''}
                </div>
              </div>
              <span className={`badge rounded-pill ${s.status === 'active' ? 'bg-success-subtle text-success-emphasis' : 'bg-primary-subtle text-primary-emphasis'}`}>
                {s.status === 'active' ? t('trwa') : t('zaplanowane')}
              </span>
              {(isAdmin || mine) && (
                <button className="btn btn-sm btn-light" onClick={() => cancel(s)}>{t('Odwołaj')}</button>
              )}
            </div>
          )
        })}
      </div>

      {!open ? (
        <button className="btn btn-sm btn-outline-primary" onClick={() => setOpen(true)} disabled={doctors.length === 0}>
          <i className="bi bi-plus-lg me-1" />{t('Zaplanuj zastępstwo')}
        </button>
      ) : (
        <form onSubmit={save} className="row g-2">
          {isAdmin && (
            <div className="col-12">
              <label className="form-label">{t('Lekarz nieobecny')}</label>
              <select className="form-select form-select-sm" required value={form.doctor_id} onChange={set('doctor_id')}>
                <option value="">{t('Wybierz…')}</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>dr {d.first_name} {d.last_name}</option>)}
              </select>
            </div>
          )}
          <div className="col-12">
            <label className="form-label">{t('Lekarz zastępujący')}</label>
            <select className="form-select form-select-sm" required value={form.substitute_id} onChange={set('substitute_id')}>
              <option value="">{t('Wybierz…')}</option>
              {doctors.filter((d) => String(d.id) !== form.doctor_id).map((d) => (
                <option key={d.id} value={d.id}>dr {d.first_name} {d.last_name}</option>
              ))}
            </select>
          </div>
          <div className="col-6">
            <label className="form-label">{t('Od')}</label>
            <input type="date" className="form-control form-control-sm" required min={today()}
              value={form.start_date} onChange={set('start_date')} />
          </div>
          <div className="col-6">
            <label className="form-label">{t('Do (włącznie)')}</label>
            <input type="date" className="form-control form-control-sm" required min={form.start_date}
              value={form.end_date} onChange={set('end_date')} />
          </div>
          <div className="col-12">
            <input className="form-control form-control-sm" maxLength={200} placeholder={t('Uwagi dla zastępcy (opcjonalnie)')}
              value={form.note} onChange={set('note')} />
          </div>
          <div className="col-12 d-flex gap-2">
            <button className="btn btn-sm btn-primary" disabled={saving}>{saving ? t('Zapisywanie…') : t('Przekaż pacjentów')}</button>
            <button type="button" className="btn btn-sm btn-light" onClick={() => setOpen(false)}>{t('Anuluj')}</button>
          </div>
          <div className="form-text">
            {t('W tych dniach lekarz zastępujący zobaczy aktywne leczenia, alerty i wiadomości. Pacjenci dostaną e-mail.')}
          </div>
        </form>
      )}
    </div>
  )
}
