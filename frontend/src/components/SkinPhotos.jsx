import { useEffect, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import AuthImage from './AuthImage'
import { forgetPhoto } from '../utils/photoCache'
import EmptyState from './EmptyState'
import Loading from './Loading'
import PhotoCompare from './PhotoCompare'
import PhotoUpload from './PhotoUpload'
import FinishedNotice from './FinishedNotice'
import { useToast } from '../hooks/useToast'
import { formatDate } from '../utils/dates'
import { apiError } from '../utils/errors'
import { t, ts } from '../i18n'

export default function SkinPhotos({ treatmentId, readOnly = false }) {
  const { user } = useAuth()
  const notify = useToast()
  const [photos, setPhotos] = useState(null)
  const [area, setArea] = useState(null)
  const [confirmId, setConfirmId] = useState(null)

  useEffect(() => {
    api.get(`/treatments/${treatmentId}/photos`).then((r) => setPhotos(r.data)).catch(() => setPhotos([]))
  }, [treatmentId])

  if (photos === null) return <Loading />

  const areas = [...new Set(photos.map((p) => p.body_area))]
  const current = area && areas.includes(area) ? area : areas[0]
  const shown = photos.filter((p) => p.body_area === current)

  function added(photo) {
    const list = [...photos, photo].sort((a, b) => a.taken_date.localeCompare(b.taken_date) || a.id - b.id)
    setPhotos(list)
    setArea(photo.body_area)
  }

  async function remove(photo) {
    try {
      await api.delete(`/photos/${photo.id}`)
      forgetPhoto(photo.id)
      setPhotos(photos.filter((p) => p.id !== photo.id))
      notify(t('Usunięto zdjęcie'))
    } catch (err) {
      notify(apiError(err, t('Nie udało się usunąć zdjęcia')), 'danger')
    }
    setConfirmId(null)
  }

  return (
    <>
      {photos.length === 0 ? (
        <div className="rc-card mb-4">
          <EmptyState icon="camera" title={t('Brak zdjęć')}>
            {user.role === 'patient'
              ? t('Rób zdjęcia tego samego miejsca co kilka tygodni, przy podobnym świetle. Łatwiej będzie zobaczyć efekty leczenia.')
              : t('Pacjent nie dodał jeszcze zdjęć. Możesz też dodać zdjęcie z wizyty.')}
          </EmptyState>
        </div>
      ) : (
        <div className="rc-card mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="rc-card-title mb-0"><i className="bi bi-images" />{t('Przed / po')}</div>
            {areas.length > 1 && (
              <div className="d-flex flex-wrap gap-1">
                {areas.map((a) => (
                  <button key={a} type="button" onClick={() => setArea(a)}
                    className={`btn btn-sm rounded-pill ${a === current ? 'btn-primary' : 'btn-outline-secondary'}`}>{ts(a)}</button>
                ))}
              </div>
            )}
          </div>
          {shown.length < 2 ? (
            <EmptyState icon="layout-split" title={t('Potrzebne są co najmniej dwa zdjęcia')}>
              {t('Dodaj kolejne zdjęcie obszaru „{area}”, żeby porównać je z pierwszym.', { area: ts(current) })}
            </EmptyState>
          ) : (
            <PhotoCompare key={current} photos={shown} />
          )}

          <h6 className="mt-4 mb-3">{t('Wszystkie zdjęcia: {area} ({count})', { area: ts(current), count: shown.length })}</h6>
          <div className="photo-grid">
            {shown.map((p) => (
              <figure key={p.id} className="photo-tile">
                <AuthImage photoId={p.id} alt={`${ts(p.body_area)} - ${formatDate(p.taken_date)}`} className="photo-thumb" />
                <figcaption>
                  <span className="fw-semibold">{formatDate(p.taken_date)}</span>
                  {p.uploaded_by !== user.id && user.role === 'patient' && <span className="text-muted"> · {t('od lekarza')}</span>}
                  {p.note && <div className="text-muted text-truncate" title={p.note}>{p.note}</div>}
                </figcaption>
                {readOnly ? null : confirmId === p.id ? (
                  <div className="photo-actions">
                    <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>{t('Usuń')}</button>
                    <button className="btn btn-light btn-sm" onClick={() => setConfirmId(null)}>{t('Anuluj')}</button>
                  </div>
                ) : (
                  <button className="photo-delete" title={t('Usuń zdjęcie')} aria-label={t('Usuń zdjęcie')}
                    onClick={() => setConfirmId(p.id)}><i className="bi bi-trash" /></button>
                )}
              </figure>
            ))}
          </div>
        </div>
      )}

      <div className="rc-card">
        <div className="rc-card-title"><i className="bi bi-camera" />{t('Dodaj zdjęcie')}</div>
        {readOnly
          ? <FinishedNotice>{t('Leczenie jest zakończone, więc nie można dodawać nowych zdjęć.')}</FinishedNotice>
          : <PhotoUpload treatmentId={treatmentId} defaultArea={current} onUploaded={added} />}
      </div>
    </>
  )
}
