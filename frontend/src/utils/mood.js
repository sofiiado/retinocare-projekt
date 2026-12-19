export const MOOD_ALERT_SCORE = 3

export function moodBadge(score) {
  if (score >= 5) return 'text-bg-danger'
  if (score >= MOOD_ALERT_SCORE) return 'bg-danger-subtle text-danger-emphasis'
  if (score >= 2) return 'bg-warning-subtle text-warning-emphasis'
  return 'bg-success-subtle text-success-emphasis'
}
