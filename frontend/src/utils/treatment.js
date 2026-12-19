import { getLocale } from '../i18n'
import { addDays, daysBetween, today } from './dates'

export const STATUS_LABEL = { active: 'aktywne', finished: 'zakończone' }

export function treatmentProgress(treatment, now = today()) {
  const day = daysBetween(treatment.start_date, now) + 1
  const total = treatment.end_date ? daysBetween(treatment.start_date, treatment.end_date) + 1 : null
  return {
    day,
    total,
    notStarted: day < 1,
    overdue: total !== null && day > total,
    percent: total ? Math.min(100, Math.max(0, (day / total) * 100)) : null,
    daysLeft: total !== null ? Math.max(0, total - day) : null,
  }
}

function lastDoseDay(treatment, now) {
  return treatment.end_date && treatment.end_date < now ? treatment.end_date : now
}

export function plannedDoseOn(treatment, doses = [], day) {
  let dose = doses.length ? doses[0].daily_dose_mg : treatment.daily_dose_mg
  for (const d of doses) if (d.start_date <= day) dose = d.daily_dose_mg
  return dose
}

export function adherenceStats(treatment, intakes = [], now = today(), window = 30) {
  const last = lastDoseDay(treatment, now)
  const startCandidate = addDays(last, -(window - 1))
  const start = startCandidate > treatment.start_date ? startCandidate : treatment.start_date
  const elapsed = last >= start ? daysBetween(start, last) + 1 : 0
  const inWindow = intakes.filter((i) => i.intake_date >= start && i.intake_date <= last)
  const taken = inWindow.filter((i) => i.taken).length
  const missed = inWindow.length - taken
  return { elapsed, taken, missed, unrecorded: Math.max(0, elapsed - inWindow.length), rate: elapsed ? taken / elapsed : null }
}

export function cumulativeDose(treatment, doses = [], now = today(), intakes = []) {
  const history = doses.length ? doses : [{ start_date: treatment.start_date, daily_dose_mg: treatment.daily_dose_mg }]
  const last = lastDoseDay(treatment, now)
  let total = 0
  history.forEach((d, i) => {
    const next = history[i + 1]
    const end = next ? addDays(next.start_date, -1) : last
    const to = end < last ? end : last
    const days = daysBetween(d.start_date, to) + 1
    if (days > 0) total += days * d.daily_dose_mg
  })
  for (const i of intakes) {
    if (i.intake_date >= treatment.start_date && i.intake_date <= last) {
      total += (i.taken ? i.dose_mg : 0) - plannedDoseOn(treatment, doses, i.intake_date)
    }
  }
  return Math.round(total)
}

export function targetDose(treatment) {
  return treatment.weight_kg ? Math.round(treatment.weight_kg * treatment.target_mg_per_kg) : null
}

export function targetReachDate(treatment, doses = [], now = today(), intakes = []) {
  const target = targetDose(treatment)
  if (!target) return null
  const remaining = target - cumulativeDose(treatment, doses, now, intakes)
  if (remaining <= 0) return now
  return addDays(now, Math.ceil(remaining / treatment.daily_dose_mg))
}

function average(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

export function severityTrend(symptoms, now = today()) {
  const inRange = (from, to) => symptoms
    .filter((s) => s.log_date > from && s.log_date <= to)
    .map((s) => s.severity)
  const weekAgo = addDays(now, -7)
  return {
    current: average(inRange(weekAgo, now)),
    previous: average(inRange(addDays(now, -14), weekAgo)),
  }
}

export function latestLabs(labs) {
  const latest = new Map()
  for (const lab of labs) {
    const prev = latest.get(lab.test_name)
    if (!prev || lab.test_date > prev.test_date || (lab.test_date === prev.test_date && lab.id > prev.id)) {
      latest.set(lab.test_name, lab)
    }
  }
  return [...latest.values()]
}

export function entryStreak(symptoms, now = today()) {
  const days = new Set(symptoms.map((s) => s.log_date))
  let day = days.has(now) ? now : addDays(now, -1)
  let streak = 0
  while (days.has(day)) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

export const formatNumber = (value, digits = 1) =>
  value.toLocaleString(getLocale(), { maximumFractionDigits: digits })
