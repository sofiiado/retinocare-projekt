import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function TreatmentEditForm({ treatment, onSaved, onCancel }) {
  const notify = useToast()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    daily_dose_mg: String(treatment.daily_dose_mg),
    dose_from: today(),
    end_date: treatment.end_date ?? '',
    notes: treatment.notes ?? '',
    weight_kg: treatment.weight_kg ? String(treatment.weight_kg) : '',
    target_mg_per_kg: String(treatment.target_mg_per_kg),
    pregnancy_prevention: treatment.pregnancy_prevention,
    lab_interval_days: String(treatment.lab_interval_days),
  })
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function save(changes, message) {
    setSaving(true)
    try {
      const res = await api.patch(`/treatments/${treatment.id}`, changes)
      notify(message)
      onSaved(res.data)
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać zmian')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  function submit(e) {
    e.preventDefault()
    const changes = {
      end_date: form.end_date || null,
      notes: form.notes || null,
      weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
      target_mg_per_kg: Number(form.target_mg_per_kg),
      pregnancy_prevention: form.pregnancy_prevention,
      lab_interval_days: Number(form.lab_interval_days),
    }
    if (doseChanged) Object.assign(changes, { daily_dose_mg: Number(form.daily_dose_mg), dose_from: form.dose_from })
    save(changes, t('Zapisano zmiany w leczeniu'))
  }

  const finished = treatment.status === 'finished'
  const doseChanged = Number(form.daily_dose_mg) !== treatment.daily_dose_mg

  function toggleStatus() {
    if (finished) {
      save({ status: 'active' }, t('Wznowiono leczenie'))
    } else {
      const end = !treatment.end_date || treatment.end_date > today() ? today() : treatment.end_date
      save({ status: 'finished', end_date: end }, t('Leczenie oznaczone jako zakończone'))
    }
  }

  return (
    <form onSubmit={submit} className="row g-3">
      <div className="col-md-4">
        <label className="form-label">{t('Dawka dobowa (mg)')}</label>
        <input className="form-control" type="number" step="0.1" min="0.1" required
          value={form.daily_dose_mg} onChange={set('daily_dose_mg')} />
      </div>
      {doseChanged && (
        <div className="col-md-4">
          <label className="form-label">{t('Nowa dawka obowiązuje od')}</label>
          <input className="form-control" type="date" min={treatment.start_date} max={today()} required
            value={form.dose_from} onChange={set('dose_from')} />
        </div>
      )}
      <div className="col-md-4">
        <label className="form-label">{t('Planowany koniec')}</label>
        <input className="form-control" type="date" min={treatment.start_date}
          value={form.end_date} onChange={set('end_date')} />
      </div>
      <div className="col-md-4">
        <label className="form-label">{t('Masa ciała (kg)')}</label>
        <input className="form-control" type="number" step="0.1" min="1" max="400"
          value={form.weight_kg} onChange={set('weight_kg')} />
      </div>
      <div className="col-md-4">
        <label className="form-label">{t('Dawka docelowa (mg/kg)')}</label>
        <input className="form-control" type="number" step="1" min="50" max="300" required
          value={form.target_mg_per_kg} onChange={set('target_mg_per_kg')} />
      </div>
      <div className="col-md-4">
        <label className="form-label">{t('Badania kontrolne co (dni)')}</label>
        <input className="form-control" type="number" min="7" max="120" required
          value={form.lab_interval_days} onChange={set('lab_interval_days')} />
      </div>
      <div className="col-12">
        <div className="form-check">
          <input className="form-check-input" type="checkbox" id="edit-pregnancy" checked={form.pregnancy_prevention}
            onChange={(e) => setForm({ ...form, pregnancy_prevention: e.target.checked })} />
          <label className="form-check-label" htmlFor="edit-pregnancy">{t('Program zapobiegania ciąży')}</label>
        </div>
      </div>
      <div className="col-12">
        <label className="form-label">{t('Uwagi')}</label>
        <textarea className="form-control" rows="2" value={form.notes} onChange={set('notes')} />
      </div>
      <div className="col-12 d-flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={saving}><i className="bi bi-check-lg me-1" />{t('Zapisz')}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>{t('Anuluj')}</button>
        <button type="button" className={`btn ms-auto ${finished ? 'btn-outline-primary' : 'btn-outline-danger'}`}
          disabled={saving} onClick={toggleStatus}>
          <i className={`bi ${finished ? 'bi-arrow-counterclockwise' : 'bi-flag'} me-1`} />
          {finished ? t('Wznów leczenie') : t('Zakończ leczenie')}
        </button>
      </div>
    </form>
  )
}
