import { useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const PRESETS = {
  ALT: { unit: 'U/l', ref_min: '0', ref_max: '40' },
  AST: { unit: 'U/l', ref_min: '0', ref_max: '40' },
  Cholesterol: { unit: 'mg/dl', ref_min: '0', ref_max: '190' },
  Trójglicerydy: { unit: 'mg/dl', ref_min: '0', ref_max: '150' },
  Glukoza: { unit: 'mg/dl', ref_min: '70', ref_max: '99' },
}

const EMPTY = { test_name: '', value: '', unit: '', ref_min: '', ref_max: '' }

export default function LabForm({ treatmentId, onAdded }) {
  const notify = useToast()
  const [form, setForm] = useState({ test_date: today(), ...EMPTY })
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  function setName(e) {
    const name = e.target.value
    setForm({ ...form, test_name: name, ...(PRESETS[name] ?? {}) })
  }

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    const num = (v) => (v === '' ? null : Number(v))
    try {
      const res = await api.post(`/treatments/${treatmentId}/labs`, {
        ...form, value: Number(form.value), ref_min: num(form.ref_min), ref_max: num(form.ref_max),
      })
      onAdded(res.data)
      setForm({ ...form, ...EMPTY })
      notify(res.data.out_of_range ? t('Zapisano - wynik poza normą') : t('Zapisano wynik badania'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się zapisać wyniku')), 'danger')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="row g-2">
      <div className="col-sm-6 col-lg-3">
        <label className="form-label">{t('Data')}</label>
        <input type="date" className="form-control" required value={form.test_date} onChange={set('test_date')} />
      </div>
      <div className="col-sm-6 col-lg-3">
        <label className="form-label">{t('Badanie')}</label>
        <input className="form-control" list="lab-presets" placeholder={t('np. ALT')} required maxLength={100}
          value={form.test_name} onChange={setName} />
        <datalist id="lab-presets">
          {Object.keys(PRESETS).map((n) => <option key={n} value={n} />)}
        </datalist>
      </div>
      <div className="col-6 col-lg-2">
        <label className="form-label">{t('Wynik')}</label>
        <input className="form-control" type="number" step="any" required value={form.value} onChange={set('value')} />
      </div>
      <div className="col-6 col-lg-2">
        <label className="form-label">{t('Jednostka')}</label>
        <input className="form-control" required maxLength={20} value={form.unit} onChange={set('unit')} />
      </div>
      <div className="col-6 col-lg-1">
        <label className="form-label">{t('Od')}</label>
        <input className="form-control" type="number" step="any" value={form.ref_min} onChange={set('ref_min')} />
      </div>
      <div className="col-6 col-lg-1">
        <label className="form-label">{t('Do')}</label>
        <input className="form-control" type="number" step="any" value={form.ref_max} onChange={set('ref_max')} />
      </div>
      <div className="col-12">
        <button className="btn btn-primary" disabled={saving}>
          <i className="bi bi-plus-lg me-1" />{saving ? t('Zapisywanie…') : t('Dodaj wynik')}
        </button>
      </div>
    </form>
  )
}
