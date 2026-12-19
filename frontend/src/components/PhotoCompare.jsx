import { useState } from 'react'
import AuthImage from './AuthImage'
import { daysBetween, formatDate } from '../utils/dates'
import { t, tn } from '../i18n'

export default function PhotoCompare({ photos }) {
  const [beforeId, setBeforeId] = useState(photos[0].id)
  const [afterId, setAfterId] = useState(photos[photos.length - 1].id)
  const [mode, setMode] = useState('slider')
  const [pos, setPos] = useState(50)

  const before = photos.find((p) => p.id === beforeId) ?? photos[0]
  const after = photos.find((p) => p.id === afterId) ?? photos[photos.length - 1]
  const gap = daysBetween(before.taken_date, after.taken_date)

  const select = (value, onChange) => (
    <select className="form-select form-select-sm" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {photos.map((p) => <option key={p.id} value={p.id}>{formatDate(p.taken_date)}{p.note ? ` - ${p.note}` : ''}</option>)}
    </select>
  )

  return (
    <div>
      <div className="row g-2 align-items-end mb-3">
        <div className="col-sm-4"><label className="form-label">{t('Przed')}</label>{select(before.id, setBeforeId)}</div>
        <div className="col-sm-4"><label className="form-label">{t('Po')}</label>{select(after.id, setAfterId)}</div>
        <div className="col-sm-4 d-flex justify-content-sm-end">
          <div className="btn-group btn-group-sm" role="group" aria-label={t('Tryb porównania')}>
            <button type="button" className={`btn ${mode === 'slider' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setMode('slider')}><i className="bi bi-layout-split me-1" />{t('Suwak')}</button>
            <button type="button" className={`btn ${mode === 'side' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setMode('side')}><i className="bi bi-layout-sidebar me-1" />{t('Obok siebie')}</button>
          </div>
        </div>
      </div>

      {mode === 'slider' ? (
        <div className="compare-slider">
          <AuthImage photoId={after.id} alt={`${t('Po')} - ${formatDate(after.taken_date)}`} className="compare-img" />
          <div className="compare-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
            <AuthImage photoId={before.id} alt={`${t('Przed')} - ${formatDate(before.taken_date)}`} className="compare-img" />
          </div>
          <div className="compare-handle" style={{ left: `${pos}%` }}><span><i className="bi bi-arrows" /></span></div>
          <span className="compare-label start">{t('Przed')} · {formatDate(before.taken_date)}</span>
          <span className="compare-label end">{t('Po')} · {formatDate(after.taken_date)}</span>
          <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))}
            className="compare-range" aria-label={t('Przesuń, aby porównać zdjęcia')} />
        </div>
      ) : (
        <div className="row g-2">
          {[[t('Przed'), before], [t('Po'), after]].map(([label, p]) => (
            <div key={label} className="col-6">
              <div className="compare-side">
                <AuthImage photoId={p.id} alt={`${label} - ${formatDate(p.taken_date)}`} className="compare-img" />
                <span className="compare-label start">{label} · {formatDate(p.taken_date)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="small text-muted mt-2">
        {gap === 0 ? t('Zdjęcia z tego samego dnia.')
          : t('Odstęp między zdjęciami: {days}.', { days: tn(Math.abs(gap), { one: '{n} dzień', few: '{n} dni', many: '{n} dni' }) })}
      </div>
    </div>
  )
}
