import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Tooltip, Legend,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import EmptyState from './EmptyState'
import { formatShortDate } from '../utils/dates'
import { chartPalette } from '../utils/chartColors'
import { useTheme } from '../hooks/useTheme'
import { t, ts } from '../i18n'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

export default function SymptomChart({ symptoms, height = 280 }) {
  const { theme } = useTheme()
  const colors = chartPalette(theme).series
  if (symptoms.length === 0) {
    return (
      <EmptyState icon="graph-up" title={t('Brak wpisów w dzienniku')}>
        {t('Wykres pojawi się po dodaniu pierwszego wpisu o objawach.')}
      </EmptyState>
    )
  }
  const dates = [...new Set(symptoms.map((s) => s.log_date))].sort()
  const names = [...new Set(symptoms.map((s) => s.symptom))]
  const datasets = names.map((name, i) => ({
    label: ts(name),
    spanGaps: true,
    tension: 0.3,
    borderWidth: 2,
    pointRadius: 3,
    borderColor: colors[i % colors.length],
    backgroundColor: colors[i % colors.length],
    data: dates.map(
      (d) => symptoms.find((s) => s.symptom === name && s.log_date === d)?.severity ?? null,
    ),
  }))
  const options = {
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
    scales: {
      y: { min: 0, max: 5, ticks: { stepSize: 1 }, title: { display: true, text: t('Nasilenie') } },
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
    },
  }
  return (
    <div style={{ height }}>
      <Line key={theme} data={{ labels: dates.map(formatShortDate), datasets }} options={options} />
    </div>
  )
}
