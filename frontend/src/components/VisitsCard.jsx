import { useEffect, useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import AcneGradeChart from './AcneGradeChart'
import AddToCalendar from './AddToCalendar'
import { apiError } from '../utils/errors'
import { ACNE_GRADES, VISIT_STATUS, defaultVisitInput, formatVisitTime, isPast } from '../utils/visits'
import { t } from '../i18n'

function GradeBadge({ grade }) {
  if (grade === null || grade === undefined) return null
  const g = ACNE_GRADES[grade]
  return <span className={`badge rounded-pill ${g.cls}`}>IGA {g.value} - {t(g.label)}</span>
}

function CompleteForm({ visit, onSaved, onCancel }) {
  const notify = useToast()
  const [grade, setGrade] = useState(visit.acne_grade ?? '')
  const [note, setNote] = useState(visit.doctor_note ?? '')
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.patch(`/visits/${visit.id}`, {
        status: 'done', acne_grade: grade === '' ? null : Number(grade), doctor_note: note.trim() || null,
      })
      notify(t('Zapisano wizytę'))
      onSaved(res.data)
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać wizyty')), 'danger')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="visit-form mt-2">
      <label className="form-label">{t('Ocena nasilenia trądziku (IGA)')}</label>
      <div className="d-flex flex-wrap gap-1 mb-2" role="radiogroup" aria-label={t('Ocena IGA')}>
        {ACNE_GRADES.map((g) => (
          <button key={g.value} type="button" role="radio" aria-checked={Number(grade) === g.value && grade !== ''}
            className={`btn btn-sm ${grade !== '' && Number(grade) === g.value ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setGrade(g.value)}>
            {g.value} - {t(g.label)}
          </button>
        ))}
      </div>
      <label className="form-label">{t('Notatka z wizyty')} <span className="text-muted fw-normal">{t('(widzi ją tylko lekarz)')}</span></label>
      <textarea className="form-control mb-2" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)}
        placeholder={t('Np. ocena tolerancji leczenia, decyzja o dawce, zalecenia')} />
      <div className="d-flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={saving || grade === ''}>
          <i className="bi bi-check-lg me-1" />{t('Zapisz wizytę')}
        </button>
        <button type="button" className="btn btn-light btn-sm" onClick={onCancel}>{t('Anuluj')}</button>
      </div>
    </form>
  )
}

export default function VisitsCard({ treatment, editable = false, calendarTitle }) {
  const notify = useToast()
  const [visits, setVisits] = useState(null)
  const [newDate, setNewDate] = useState(defaultVisitInput)
  const [editing, setEditing] = useState(null)
  const [moving, setMoving] = useState(null)

  useEffect(() => {
    api.get(`/treatments/${treatment.id}/visits`).then((r) => setVisits(r.data)).catch(() => setVisits([]))
  }, [treatment.id])

  const replace = (visit) => setVisits((list) => list.map((v) => (v.id === visit.id ? visit : v))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)))

  async function plan(e) {
    e.preventDefault()
    try {
      const res = await api.post(`/treatments/${treatment.id}/visits`, { scheduled_at: newDate })
      setVisits((list) => [...list, res.data].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)))
      notify(t('Zaplanowano wizytę: {time}', { time: formatVisitTime(res.data.scheduled_at) }))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zaplanować wizyty')), 'danger')
    }
  }

  async function change(visit, body, message) {
    try {
      const res = await api.patch(`/visits/${visit.id}`, body)
      replace(res.data)
      setMoving(null)
      notify(message)
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  async function remove(visit) {
    try {
      await api.delete(`/visits/${visit.id}`)
      setVisits((list) => list.filter((v) => v.id !== visit.id))
    } catch (err) {
      notify(apiError(err), 'danger')
    }
  }

  if (visits === null) return null
  const canPlan = editable && treatment.status === 'active'
  const planned = visits.filter((v) => v.status === 'planned')
  const history = visits.filter((v) => v.status !== 'planned').reverse()
  if (!editable && visits.length === 0) return null

  return (
    <div className="rc-card">
      <div className="rc-card-title"><i className="bi bi-calendar-event" />{t('Wizyty kontrolne')}</div>

      {canPlan && (
        <form onSubmit={plan} className="d-flex flex-wrap gap-2 align-items-end mb-3">
          <div>
            <label className="form-label small mb-1">{t('Nowa wizyta')}</label>
            <input type="datetime-local" className="form-control form-control-sm" required value={newDate}
              onChange={(e) => setNewDate(e.target.value)} />
          </div>
          <button className="btn btn-sm btn-primary"><i className="bi bi-calendar-plus me-1" />{t('Zaplanuj')}</button>
        </form>
      )}

      {planned.length === 0 && history.length === 0 && (
        <p className="text-muted small mb-0">{t('Nie zaplanowano jeszcze żadnej wizyty.')}</p>
      )}

      <div className="d-flex flex-column gap-2">
        {planned.map((v) => {
          const toComplete = isPast(v.scheduled_at)
          return (
            <div key={v.id} className={`visit-row ${toComplete ? 'needs-action' : ''}`}>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <i className="bi bi-calendar-check text-primary" />
                <span className="fw-semibold">{formatVisitTime(v.scheduled_at)}</span>
                <span className={`badge rounded-pill ${toComplete ? 'text-bg-warning' : 'bg-primary-subtle text-primary-emphasis'}`}>
                  {toComplete ? t('do uzupełnienia') : t('zaplanowana')}
                </span>
                {!editable && !toComplete && (
                  <div className="ms-auto"><AddToCalendar visit={v} title={calendarTitle} /></div>
                )}
                {editable && treatment.status === 'active' && editing !== v.id && (
                  <div className="ms-auto d-flex gap-1 flex-wrap">
                    {!toComplete && <AddToCalendar visit={v} title={calendarTitle} />}
                    {toComplete ? (
                      <button className="btn btn-sm btn-primary" onClick={() => setEditing(v.id)}>{t('Zapisz przebieg wizyty')}</button>
                    ) : (
                      <button className="btn btn-sm btn-light" onClick={() => setMoving({ id: v.id, value: v.scheduled_at.slice(0, 16) })}>
                        {t('Przenieś')}
                      </button>
                    )}
                    <button className="btn btn-sm btn-light" onClick={() => change(v, { status: 'cancelled' }, t('Odwołano wizytę'))}>{t('Odwołaj')}</button>
                    <button className="btn btn-sm btn-light text-danger" title={t('Usuń')} aria-label={t('Usuń wizytę')} onClick={() => remove(v)}>
                      <i className="bi bi-trash" />
                    </button>
                  </div>
                )}
              </div>
              {moving?.id === v.id && (
                <div className="d-flex flex-wrap gap-2 mt-2">
                  <input type="datetime-local" className="form-control form-control-sm w-auto" value={moving.value}
                    onChange={(e) => setMoving({ ...moving, value: e.target.value })} />
                  <button className="btn btn-sm btn-primary"
                    onClick={() => change(v, { scheduled_at: moving.value }, t('Przeniesiono wizytę'))}>{t('Zapisz')}</button>
                  <button className="btn btn-sm btn-light" onClick={() => setMoving(null)}>{t('Anuluj')}</button>
                </div>
              )}
              {editing === v.id && (
                <CompleteForm visit={v} onCancel={() => setEditing(null)}
                  onSaved={(saved) => { replace(saved); setEditing(null) }} />
              )}
            </div>
          )
        })}

        {history.map((v) => (
          <div key={v.id} className="visit-row past">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <i className={`bi ${v.status === 'done' ? 'bi-check-circle text-success' : 'bi-x-circle text-muted'}`} />
              <span className={v.status === 'cancelled' ? 'text-muted text-decoration-line-through' : 'fw-semibold'}>
                {formatVisitTime(v.scheduled_at)}
              </span>
              {v.status === 'done' ? <GradeBadge grade={v.acne_grade} /> : <span className="small text-muted">{t(VISIT_STATUS[v.status])}</span>}
              {editable && v.status === 'done' && editing !== v.id && (
                <button className="btn btn-sm btn-light ms-auto" onClick={() => setEditing(v.id)}>{t('Edytuj')}</button>
              )}
            </div>
            {editable && v.doctor_note && editing !== v.id && <div className="small mt-1 visit-note">{v.doctor_note}</div>}
            {editing === v.id && (
              <CompleteForm visit={v} onCancel={() => setEditing(null)}
                onSaved={(saved) => { replace(saved); setEditing(null) }} />
            )}
          </div>
        ))}
      </div>

      {visits.filter((v) => v.status === 'done' && v.acne_grade !== null).length >= 2 && (
        <div className="mt-3">
          <div className="small fw-semibold mb-1">{t('Nasilenie trądziku na kolejnych wizytach')}</div>
          <AcneGradeChart visits={visits} />
        </div>
      )}
    </div>
  )
}
