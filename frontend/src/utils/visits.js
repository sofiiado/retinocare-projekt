import { getLocale } from '../i18n'

export const ACNE_GRADES = [
  { value: 0, label: 'czysta skóra', cls: 'bg-success-subtle text-success-emphasis' },
  { value: 1, label: 'prawie czysta', cls: 'bg-success-subtle text-success-emphasis' },
  { value: 2, label: 'łagodny', cls: 'bg-info-subtle text-info-emphasis' },
  { value: 3, label: 'umiarkowany', cls: 'bg-warning-subtle text-warning-emphasis' },
  { value: 4, label: 'ciężki', cls: 'bg-danger-subtle text-danger-emphasis' },
]

export const VISIT_STATUS = { planned: 'zaplanowana', done: 'odbyta', cancelled: 'odwołana' }

export function parseLocalDateTime(value) {
  const [date, time = '00:00'] = value.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, min)
}

export function formatVisitTime(value) {
  return parseLocalDateTime(value).toLocaleString(getLocale(), {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function defaultVisitInput(daysAhead = 28) {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  d.setHours(10, 0, 0, 0)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const isPast = (value) => parseLocalDateTime(value) <= new Date()
