import { getLocale, t, tn } from '../i18n'


export const today = () => new Date().toLocaleDateString('sv-SE')

export function parseDate(value) {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function daysBetween(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000)
}

export function addDays(value, days) {
  const d = parseDate(value)
  d.setDate(d.getDate() + days)
  return d.toLocaleDateString('sv-SE')
}

export function formatDate(value) {
  return parseDate(value).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatShortDate(value) {
  return parseDate(value).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })
}

export function formatDateTime(value) {
  const iso = /Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`
  return new Date(iso).toLocaleString(getLocale(), {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function daysAgoLabel(days) {
  if (days <= 0) return t('dzisiaj')
  if (days === 1) return t('wczoraj')
  return tn(days, { one: '{n} dzień temu', few: '{n} dni temu', many: '{n} dni temu' })
}
