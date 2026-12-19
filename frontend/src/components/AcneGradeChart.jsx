import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { ACNE_GRADES, parseLocalDateTime } from '../utils/visits'
import { getLocale, t } from '../i18n'
import { chartPalette } from '../utils/chartColors'
import { useTheme } from '../hooks/useTheme'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip)

export default function AcneGradeChart({ visits, height = 200 }) {
  const { theme } = useTheme()
  const color = chartPalette(theme).primary
  const done = visits.filter((v) => v.status === 'done' && v.acne_grade !== null)
  if (done.length < 2) return null
  const labels = done.map((v) => parseLocalDateTime(v.scheduled_at).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' }))
  const data = {
    labels,
    datasets: [{
      label: t('Ocena IGA'),
      data: done.map((v) => v.acne_grade),
      borderColor: color,
      backgroundColor: color,
      tension: 0.25,
      pointRadius: 4,
    }],
  }
  const options = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.y} - ${t(ACNE_GRADES[ctx.parsed.y].label)}` } },
    },
    scales: {
      y: { min: 0, max: 4, ticks: { stepSize: 1, callback: (v) => `${v} ${ACNE_GRADES[v] ? t(ACNE_GRADES[v].label) : ''}` } },
      x: { grid: { display: false } },
    },
  }
  return <div style={{ height }}><Line key={theme} data={data} options={options} /></div>
}
