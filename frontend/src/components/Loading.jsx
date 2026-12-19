import { t } from '../i18n'

export default function Loading({ text = t('Ładowanie…') }) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted py-5 justify-content-center">
      <div className="spinner-border spinner-border-sm" role="status" />
      {text}
    </div>
  )
}
