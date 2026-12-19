import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import SymptomSelect from './SymptomSelect'
import SymptomTip from './SymptomTip'
import { useSymptomCatalog } from '../hooks/useSymptomCatalog'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function SymptomForm({ treatmentId, onAdded }) {
  const notify = useToast()
  const { other } = useSymptomCatalog()
  const [form, setForm] = useState({ log_date: today(), symptom: '', severity: 3, note: '' })
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const noteRequired = form.symptom === other

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const body = { ...form, severity: Number(form.severity), note: form.note.trim() || null }
      const res = await api.post(`/treatments/${treatmentId}/symptoms`, body)
      onAdded(res.data)
      setForm({ ...form, symptom: '', note: '' })
      notify(t('Zapisano wpis w dzienniku'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać wpisu')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="row g-3">
      <div className="col-sm-6 col-lg-3">
        <label className="form-label">{t('Data')}</label>
        <input type="date" className="form-control" value={form.log_date} max={today()}
          onChange={set('log_date')} required />
      </div>
      <div className="col-sm-6 col-lg-4">
        <label className="form-label">{t('Objaw')}</label>
        <SymptomSelect value={form.symptom} onChange={set('symptom')} />
      </div>
      <div className="col-lg-5">
        <label className="form-label">{t('Nasilenie: {value} / 5', { value: form.severity })}</label>
        <input type="range" className="form-range mt-2" min="1" max="5" step="1"
          value={form.severity} onChange={set('severity')} />
        <div className="d-flex justify-content-between small text-muted">
          <span>{t('łagodne')}</span><span>{t('bardzo silne')}</span>
        </div>
      </div>
      {form.symptom && (
        <div className="col-12"><SymptomTip symptom={form.symptom} severity={Number(form.severity)} /></div>
      )}
      <div className="col-lg-9">
        <label className="form-label">{noteRequired ? t('Opis objawu (wymagany)') : t('Notatka (opcjonalnie)')}</label>
        <input className="form-control" required={noteRequired} maxLength={1000}
          placeholder={noteRequired ? t('Jaki objaw się pojawił?') : t('Co jeszcze warto przekazać lekarzowi?')}
          value={form.note} onChange={set('note')} />
      </div>
      <div className="col-lg-3 d-flex align-items-end">
        <button className="btn btn-primary w-100" disabled={saving}>
          <i className="bi bi-plus-lg me-1" />{saving ? t('Zapisywanie…') : t('Dodaj wpis')}
        </button>
      </div>
    </form>
  )
}
