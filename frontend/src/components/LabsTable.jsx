import { useState } from 'react'
import api from '../api/client'
import EmptyState from './EmptyState'
import { useToast } from '../hooks/useToast'
import { formatDate, formatShortDate, today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'

function EditRow({ lab, onSaved, onCancel }) {
  const notify = useToast()
  const str = (v) => (v === null || v === undefined ? '' : String(v))
  const [form, setForm] = useState({
    test_date: lab.test_date, test_name: lab.test_name, value: str(lab.value), unit: lab.unit,
    ref_min: str(lab.ref_min), ref_max: str(lab.ref_max),
  })
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function save() {
    setSaving(true)
    const num = (v) => (v === '' ? null : Number(v))
    try {
      const res = await api.put(`/labs/${lab.id}`, {
        ...form, value: Number(form.value), ref_min: num(form.ref_min), ref_max: num(form.ref_max),
      })
      notify(t('Zapisano zmiany'))
      onSaved(res.data)
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać zmian')), 'danger')
      setSaving(false)
    }
  }

  const sm = 'form-control form-control-sm'
  return (
    <tr>
      <td><input type="date" className={sm} max={today()} value={form.test_date} onChange={set('test_date')} /></td>
      <td><input className={sm} value={form.test_name} onChange={set('test_name')} /></td>
      <td>
        <div className="d-flex gap-1">
          <input className={sm} type="number" step="any" style={{ width: 80 }} value={form.value} onChange={set('value')} />
          <input className={sm} style={{ width: 70 }} value={form.unit} onChange={set('unit')} />
        </div>
      </td>
      <td>
        <div className="d-flex gap-1">
          <input className={sm} type="number" step="any" style={{ width: 70 }} placeholder={t('od')} value={form.ref_min} onChange={set('ref_min')} />
          <input className={sm} type="number" step="any" style={{ width: 70 }} placeholder={t('do')} value={form.ref_max} onChange={set('ref_max')} />
        </div>
      </td>
      <td className="text-end text-nowrap">
        <button className="btn btn-primary btn-sm me-1" disabled={saving} onClick={save} title={t('Zapisz')}><i className="bi bi-check-lg" /></button>
        <button className="btn btn-light btn-sm" onClick={onCancel} title={t('Anuluj')}><i className="bi bi-x-lg" /></button>
      </td>
    </tr>
  )
}

export default function LabsTable({ labs, compact = false, editable = false, onChange }) {
  const notify = useToast()
  const [editId, setEditId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)

  if (labs.length === 0) {
    return (
      <EmptyState icon="clipboard2-pulse" title={t('Brak wyników badań')}>
        {t('Wyniki pojawią się tutaj, gdy lekarz je doda.')}
      </EmptyState>
    )
  }
  const sorted = [...labs].sort((a, b) => b.test_date.localeCompare(a.test_date) || b.id - a.id)

  async function remove(id) {
    try {
      await api.delete(`/labs/${id}`)
      onChange(labs.filter((l) => l.id !== id))
      notify(t('Usunięto wynik'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się usunąć wyniku')), 'danger')
    }
    setConfirmId(null)
  }

  return (
    <div className="table-responsive">
      <table className="table align-middle">
        <thead>
          <tr><th>{t('Data')}</th><th>{t('Badanie')}</th><th>{t('Wynik')}</th>{!compact && <th>{t('Norma')}</th>}<th></th></tr>
        </thead>
        <tbody>
          {sorted.map((l) => editId === l.id ? (
            <EditRow key={l.id} lab={l} onCancel={() => setEditId(null)}
              onSaved={(updated) => { onChange(labs.map((x) => (x.id === updated.id ? updated : x))); setEditId(null) }} />
          ) : (
            <tr key={l.id}>
              <td className="text-nowrap">{compact ? formatShortDate(l.test_date) : formatDate(l.test_date)}</td>
              <td>{ts(l.test_name)}</td>
              <td className={`text-nowrap fw-semibold ${l.out_of_range ? 'text-danger' : ''}`}>
                {l.value} {l.unit}
              </td>
              {!compact && <td className="text-muted text-nowrap">{l.ref_min ?? '-'} - {l.ref_max ?? '-'}</td>}
              <td className="text-end text-nowrap">
                {l.out_of_range
                  ? <span className="badge rounded-pill text-bg-danger">{t('poza normą')}</span>
                  : <span className="badge rounded-pill bg-success-subtle text-success-emphasis">{t('w normie')}</span>}
                {editable && (confirmId === l.id ? (
                  <>
                    <button className="btn btn-danger btn-sm ms-2 me-1" onClick={() => remove(l.id)}>{t('Usuń')}</button>
                    <button className="btn btn-light btn-sm" onClick={() => setConfirmId(null)}>{t('Anuluj')}</button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-link btn-sm text-secondary ms-1" title={t('Popraw')} aria-label={t('Popraw wynik')}
                      onClick={() => { setEditId(l.id); setConfirmId(null) }}><i className="bi bi-pencil" /></button>
                    <button className="btn btn-link btn-sm text-danger" title={t('Usuń')} aria-label={t('Usuń wynik')}
                      onClick={() => { setConfirmId(l.id); setEditId(null) }}><i className="bi bi-trash" /></button>
                  </>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
