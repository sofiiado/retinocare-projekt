import { t } from '../i18n'

export default function FinishedNotice({ children = t('Leczenie jest zakończone, więc nie można dodawać nowych danych.') }) {
  return (
    <div className="alert alert-light border d-flex align-items-center gap-2 mb-0">
      <i className="bi bi-flag text-primary" />{children}
    </div>
  )
}
