import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import Loading from '../components/Loading'
import { useToast } from '../hooks/useToast'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

export default function NewTreatment() {
  const navigate = useNavigate()
  const notify = useToast()
  const [params] = useSearchParams()
  const [patients, setPatients] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    patient_id: params.get('patient') ?? '', drug_name: 'Izotretynoina', daily_dose_mg: '', start_date: today(), end_date: '', notes: '',
    weight_kg: '', target_mg_per_kg: '120', pregnancy_prevention: false, lab_interval_days: '28',
  })
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  useEffect(() => {
    api.get('/users/patients').then((r) => setPatients(r.data.filter((p) => p.linked)))
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (form.end_date && form.end_date < form.start_date) {
      notify(t('Planowany koniec nie może być przed początkiem leczenia'), 'danger')
      return
    }
    setSaving(true)
    try {
      const res = await api.post('/treatments', {
        ...form,
        patient_id: Number(form.patient_id),
        daily_dose_mg: Number(form.daily_dose_mg),
        end_date: form.end_date || null,
        notes: form.notes || null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        target_mg_per_kg: Number(form.target_mg_per_kg),
        lab_interval_days: Number(form.lab_interval_days),
      })
      notify(t('Zapisano plan leczenia'))
      navigate(`/doctor/treatments/${res.data.id}`)
    } catch (err) {
      notify(apiError(err, t('Nie udało się utworzyć leczenia')), 'danger')
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title={t('Nowe leczenie')} subtitle={t('Utwórz plan leczenia dla pacjenta.')} />
      <div className="rc-card" style={{ maxWidth: 720 }}>
        {patients === null ? <Loading /> : patients.length === 0 ? (
          <EmptyState icon="person-x" title={t('Nie masz jeszcze pacjentów')}
            action={<Link to="/doctor/patients" className="btn btn-primary">{t('Zaproś pacjenta')}</Link>}>
            {t('Utwórz kod zaproszenia i przekaż go pacjentowi - po jego wpisaniu pacjent pojawi się tutaj.')}
          </EmptyState>
        ) : (
          <form onSubmit={submit} className="row g-3">
            <div className="col-12">
              <label className="form-label">{t('Pacjent')}</label>
              <select className="form-select" value={form.patient_id} onChange={set('patient_id')} required>
                <option value="">{t('Wybierz pacjenta…')}</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.last_name} {p.first_name} ({p.email})</option>
                ))}
              </select>
            </div>
            <div className="col-md-8">
              <label className="form-label">{t('Lek')}</label>
              <input className="form-control" required maxLength={100} value={form.drug_name} onChange={set('drug_name')} />
            </div>
            <div className="col-md-4">
              <label className="form-label">{t('Dawka dobowa (mg)')}</label>
              <input className="form-control" type="number" step="0.1" min="0.1" required
                value={form.daily_dose_mg} onChange={set('daily_dose_mg')} />
            </div>
            <div className="col-md-6">
              <label className="form-label">{t('Początek leczenia')}</label>
              <input className="form-control" type="date" required value={form.start_date} onChange={set('start_date')} />
            </div>
            <div className="col-md-6">
              <label className="form-label">{t('Planowany koniec (opcjonalnie)')}</label>
              <input className="form-control" type="date" min={form.start_date} value={form.end_date} onChange={set('end_date')} />
            </div>
            <div className="col-md-6">
              <label className="form-label">{t('Masa ciała pacjenta (kg)')}</label>
              <input className="form-control" type="number" step="0.1" min="1" max="400"
                value={form.weight_kg} onChange={set('weight_kg')} placeholder={t('potrzebna do dawki docelowej')} />
            </div>
            <div className="col-md-6">
              <label className="form-label">{t('Docelowa dawka skumulowana (mg/kg)')}</label>
              <input className="form-control" type="number" step="1" min="50" max="300" required
                value={form.target_mg_per_kg} onChange={set('target_mg_per_kg')} />
              <div className="form-text">{t('Zwykle 120-150 mg/kg masy ciała.')}</div>
            </div>
            <div className="col-md-6">
              <label className="form-label">{t('Badania kontrolne co (dni)')}</label>
              <input className="form-control" type="number" min="7" max="120" required
                value={form.lab_interval_days} onChange={set('lab_interval_days')} />
              <div className="form-text">{t('Próby wątrobowe i lipidogram; pacjent dostanie przypomnienie.')}</div>
            </div>
            <div className="col-12">
              <div className="form-check">
                <input className="form-check-input" type="checkbox" id="pregnancy"
                  checked={form.pregnancy_prevention}
                  onChange={(e) => setForm({ ...form, pregnancy_prevention: e.target.checked })} />
                <label className="form-check-label" htmlFor="pregnancy">
                  {t('Program zapobiegania ciąży (pacjentka w wieku rozrodczym - comiesięczny test i potwierdzenie antykoncepcji)')}
                </label>
              </div>
            </div>
            <div className="col-12">
              <label className="form-label">{t('Uwagi (opcjonalnie)')}</label>
              <textarea className="form-control" rows="3" value={form.notes} onChange={set('notes')}
                placeholder={t('np. zalecenia dotyczące kremów, kontrola lipidów co 4 tygodnie')} />
            </div>
            <div className="col-12 d-flex gap-2">
              <button className="btn btn-primary" disabled={saving}>
                <i className="bi bi-check-lg me-1" />{saving ? t('Zapisywanie…') : t('Utwórz leczenie')}
              </button>
              <Link to="/doctor" className="btn btn-outline-secondary">{t('Anuluj')}</Link>
            </div>
          </form>
        )}
      </div>
    </>
  )
}
