import { useState } from 'react'
import api from '../api/client'
import EmptyState from './EmptyState'
import SymptomSelect from './SymptomSelect'
import { useToast } from '../hooks/useToast'
import { formatDate, today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'

const PAGE_SIZE = 20

const SEVERITY_CLASS = ['', 'bg-success-subtle text-success-emphasis', 'bg-success-subtle text-success-emphasis',
  'bg-warning-subtle text-warning-emphasis', 'bg-danger-subtle text-danger-emphasis', 'text-bg-danger']

function EditRow({ entry, onSaved, onCancel }) {
  const notify = useToast()
  const [form, setForm] = useState({ ...entry, note: entry.note ?? '' })
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function save() {
    setSaving(true)
    try {
      const res = await api.put(`/symptoms/${entry.id}`, {
        log_date: form.log_date, symptom: form.symptom, severity: Number(form.severity), note: form.note.trim() || null,
      })
      notify(t('Zapisano zmiany'))
      onSaved(res.data)
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać zmian')), 'danger')
      setSaving(false)
    }
  }

  return (
    <tr>
      <td><input type="date" className="form-control form-control-sm" max={today()} value={form.log_date} onChange={set('log_date')} /></td>
      <td><SymptomSelect className="form-select form-select-sm" value={form.symptom} onChange={set('symptom')} /></td>
      <td>
        <select className="form-select form-select-sm" value={form.severity} onChange={set('severity')}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
        </select>
      </td>
      <td><input className="form-control form-control-sm" value={form.note} onChange={set('note')} placeholder={t('Notatka')} /></td>
      <td className="text-end text-nowrap">
        <button className="btn btn-primary btn-sm me-1" disabled={saving} onClick={save} title={t('Zapisz')}><i className="bi bi-check-lg" /></button>
        <button className="btn btn-light btn-sm" onClick={onCancel} title={t('Anuluj')}><i className="bi bi-x-lg" /></button>
      </td>
    </tr>
  )
}

export default function SymptomHistory({ symptoms, limit, editable = false, onChange }) {
  const notify = useToast()
  const [editId, setEditId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const [visible, setVisible] = useState(PAGE_SIZE)

  if (symptoms.length === 0) {
    return (
      <EmptyState icon="journal-medical" title={t('Dziennik jest pusty')}>
        {t('Tutaj pojawi się historia zgłoszonych objawów.')}
      </EmptyState>
    )
  }
  const sorted = [...symptoms].sort((a, b) => b.log_date.localeCompare(a.log_date) || b.id - a.id)
  const shown = sorted.slice(0, limit ?? visible)
  const hidden = limit ? 0 : sorted.length - shown.length

  async function remove(id) {
    try {
      await api.delete(`/symptoms/${id}`)
      onChange(symptoms.filter((s) => s.id !== id))
      notify(t('Usunięto wpis'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się usunąć wpisu')), 'danger')
    }
    setConfirmId(null)
  }

  return (
    <div className="table-responsive">
      <table className="table align-middle">
        <thead><tr><th>{t('Data')}</th><th>{t('Objaw')}</th><th>{t('Nasilenie')}</th><th>{t('Notatka')}</th>{editable && <th />}</tr></thead>
        <tbody>
          {shown.map((s) => editId === s.id ? (
            <EditRow key={s.id} entry={s} onCancel={() => setEditId(null)}
              onSaved={(updated) => { onChange(symptoms.map((x) => (x.id === updated.id ? updated : x))); setEditId(null) }} />
          ) : (
            <tr key={s.id}>
              <td className="text-nowrap">{formatDate(s.log_date)}</td>
              <td>{ts(s.symptom)}</td>
              <td><span className={`badge rounded-pill ${SEVERITY_CLASS[s.severity]}`}>{s.severity} / 5</span></td>
              <td className="text-muted small">{s.note || '-'}</td>
              {editable && (
                <td className="text-end text-nowrap">
                  {confirmId === s.id ? (
                    <>
                      <button className="btn btn-danger btn-sm me-1" onClick={() => remove(s.id)}>{t('Usuń')}</button>
                      <button className="btn btn-light btn-sm" onClick={() => setConfirmId(null)}>{t('Anuluj')}</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-link btn-sm text-secondary" title={t('Popraw')} aria-label={t('Popraw wpis')}
                        onClick={() => { setEditId(s.id); setConfirmId(null) }}><i className="bi bi-pencil" /></button>
                      <button className="btn btn-link btn-sm text-danger" title={t('Usuń')} aria-label={t('Usuń wpis')}
                        onClick={() => { setConfirmId(s.id); setEditId(null) }}><i className="bi bi-trash" /></button>
                    </>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 && (
        <div className="text-center">
          <button className="btn btn-outline-secondary btn-sm" onClick={() => setVisible(visible + PAGE_SIZE)}>
            <i className="bi bi-chevron-down me-1" />{t('Pokaż starsze wpisy ({count})', { count: hidden })}
          </button>
        </div>
      )}
    </div>
  )
}
