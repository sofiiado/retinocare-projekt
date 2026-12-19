import { useEffect, useState } from 'react'
import api from '../api/client'
import { useToast } from '../hooks/useToast'
import { today } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t } from '../i18n'

const BODY_AREAS = ['Twarz', 'Czoło', 'Policzki', 'Broda', 'Plecy', 'Klatka piersiowa', 'Ramiona']
const MAX_MB = 10

export default function PhotoUpload({ treatmentId, defaultArea, onUploaded }) {
  const notify = useToast()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [form, setForm] = useState({ taken_date: today(), body_area: defaultArea || 'Twarz', note: '' })
  const [sending, setSending] = useState(false)
  const [inputKey, setInputKey] = useState(0)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function pick(e) {
    const chosen = e.target.files[0] ?? null
    if (chosen && chosen.size > MAX_MB * 1024 * 1024) {
      notify(t('Zdjęcie może mieć najwyżej {mb} MB', { mb: MAX_MB }), 'danger')
      setInputKey(inputKey + 1)
      return
    }
    setFile(chosen)
    setPreview(chosen ? URL.createObjectURL(chosen) : null)
  }

  async function submit(e) {
    e.preventDefault()
    if (!file) return
    setSending(true)
    const data = new FormData()
    data.append('file', file)
    data.append('taken_date', form.taken_date)
    data.append('body_area', form.body_area)
    if (form.note) data.append('note', form.note)
    try {
      const res = await api.post(`/treatments/${treatmentId}/photos`, data)
      notify(t('Zapisano zdjęcie'))
      onUploaded(res.data)
      setFile(null)
      setPreview(null)
      setForm({ ...form, note: '' })
      setInputKey(inputKey + 1)
    } catch (err) {
      notify(apiError(err, t('Nie udało się wysłać zdjęcia')), 'danger')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="row g-3 align-items-start">
      <div className="col-md-4">
        <label className="upload-drop">
          {preview
            ? <img src={preview} alt={t('Podgląd wybranego zdjęcia')} />
            : <span><i className="bi bi-camera fs-3 d-block mb-1" />{t('Wybierz lub zrób zdjęcie')}</span>}
          <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} hidden />
        </label>
      </div>
      <div className="col-md-8">
        <div className="row g-3">
          <div className="col-sm-6">
            <label className="form-label">{t('Data zdjęcia')}</label>
            <input type="date" className="form-control" max={today()} required
              value={form.taken_date} onChange={set('taken_date')} />
          </div>
          <div className="col-sm-6">
            <label className="form-label">{t('Obszar skóry')}</label>
            <input className="form-control" list="body-areas" required maxLength={50}
              value={form.body_area} onChange={set('body_area')} />
            <datalist id="body-areas">{BODY_AREAS.map((a) => <option key={a} value={a}>{t(a)}</option>)}</datalist>
          </div>
          <div className="col-12">
            <label className="form-label">{t('Notatka (opcjonalnie)')}</label>
            <input className="form-control" value={form.note} onChange={set('note')}
              placeholder={t('np. zdjęcie przy świetle dziennym, bez makijażu')} />
          </div>
          <div className="col-12 d-flex flex-wrap align-items-center gap-3">
            <button className="btn btn-primary" disabled={!file || sending}>
              <i className="bi bi-upload me-1" />{sending ? t('Wysyłanie…') : t('Dodaj zdjęcie')}
            </button>
            <span className="small text-muted">
              <i className="bi bi-shield-lock me-1" />{t('Usuwamy z pliku dane o lokalizacji i urządzeniu.')}
            </span>
          </div>
        </div>
      </div>
    </form>
  )
}
