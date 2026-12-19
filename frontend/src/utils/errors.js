import { t, ts } from '../i18n'

export function apiError(err, fallback = t('Coś poszło nie tak. Spróbuj ponownie.')) {
  const detail = err?.response?.data?.detail
  return typeof detail === 'string' ? ts(detail) : fallback
}
