import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import { formatDate, formatShortDate } from '../utils/dates'
import { formatNumber } from '../utils/treatment'
import { chartPalette } from '../utils/chartColors'
import { useTheme } from '../hooks/useTheme'
import { getLocale, t, ts } from '../i18n'

const normBand = {
  id: 'normBand',
  beforeDatasetsDraw(chart, _args, opts) {
    if (opts.min == null && opts.max == null) return
    const { ctx, chartArea: area, scales: { y } } = chart
    const top = opts.max == null ? area.top : Math.max(area.top, y.getPixelForValue(opts.max))
    const bottom = opts.min == null ? area.bottom : Math.min(area.bottom, y.getPixelForValue(opts.min))
    if (bottom <= top) return
    ctx.save()
    ctx.fillStyle = opts.fill
    ctx.fillRect(area.left, top, area.right - area.left, bottom - top)
    ctx.strokeStyle = opts.line
    ctx.setLineDash([4, 4])
    ctx.lineWidth = 1
    for (const [value, py] of [[opts.max, top], [opts.min, bottom]]) {
      if (value == null || py <= area.top || py >= area.bottom) continue
      ctx.beginPath()
      ctx.moveTo(area.left, py)
      ctx.lineTo(area.right, py)
      ctx.stroke()
    }
    ctx.restore()
  },
}

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, normBand)

function LabTrend({ name, results }) {
  const { theme } = useTheme()
  const palette = chartPalette(theme)
  const latest = results[results.length - 1]
  const previous = results[results.length - 2]
  const values = results.map((r) => r.value)
  const bounds = [...values, latest.ref_min, latest.ref_max].filter((v) => v != null)
  const pad = (Math.max(...bounds) - Math.min(...bounds)) * 0.15 || Math.abs(latest.value) * 0.2 || 1
  const pointColors = results.map((r) => (r.out_of_range ? palette.danger : palette.primary))

  const data = {
    labels: results.map((r) => formatShortDate(r.test_date)),
    datasets: [{
      label: ts(name),
      data: values,
      borderColor: palette.primary,
      borderWidth: 2,
      tension: 0.25,
      pointRadius: 5,
      pointHoverRadius: 7,
      pointBackgroundColor: pointColors,
      pointBorderColor: pointColors,
    }],
  }

  const options = {
    maintainAspectRatio: false,
    layout: { padding: { top: 4 } },
    scales: {
      x: { grid: { display: false }, offset: results.length === 1, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
      y: {
        suggestedMin: Math.max(0, Math.min(...bounds) - pad),
        suggestedMax: Math.max(...bounds) + pad,
        ticks: { maxTicksLimit: 5 },
      },
    },
    plugins: {
      legend: { display: false },
      normBand: { min: latest.ref_min, max: latest.ref_max, fill: palette.normFill, line: palette.normLine },
      tooltip: {
        callbacks: {
          title: (items) => formatDate(results[items[0].dataIndex].test_date),
          label: (item) => {
            const r = results[item.dataIndex]
            return `${formatNumber(r.value, 2)} ${r.unit}${r.out_of_range ? ` - ${t('poza normą')}` : ''}`
          },
        },
      },
    },
  }

  const diff = previous ? latest.value - previous.value : null
  const norm = latest.ref_min == null && latest.ref_max == null
    ? t('brak normy')
    : t('norma {min}-{max} {unit}', { min: latest.ref_min ?? '-', max: latest.ref_max ?? '-', unit: latest.unit })

  return (
    <div className="rc-card h-100">
      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div>
          <div className="fw-semibold">{ts(name)}</div>
          <div className="small text-muted">{norm}</div>
        </div>
        <div className="text-end">
          <div className={`fs-5 fw-bold ${latest.out_of_range ? 'text-danger' : ''}`}>
            {formatNumber(latest.value, 2)} <span className="fs-6 fw-normal text-muted">{latest.unit}</span>
          </div>
          {diff !== null && (
            <div className="small text-muted">
              {diff === 0 ? t('bez zmian') : `${diff > 0 ? '↑ +' : '↓ −'}${formatNumber(Math.abs(diff), 2)}`} {t('od poprzedniego')}
            </div>
          )}
        </div>
      </div>
      <div style={{ height: 170 }}>
        <Line key={theme} data={data} options={options} />
      </div>
    </div>
  )
}

export default function LabTrendCharts({ labs }) {
  if (labs.length === 0) return null
  const groups = new Map()
  const sorted = [...labs].sort((a, b) => a.test_date.localeCompare(b.test_date) || a.id - b.id)
  for (const lab of sorted) {
    if (!groups.has(lab.test_name)) groups.set(lab.test_name, [])
    groups.get(lab.test_name).push(lab)
  }
  const names = [...groups.keys()].sort((a, b) => ts(a).localeCompare(ts(b), getLocale()))
  return (
    <div className="row g-3">
      {names.map((name) => (
        <div key={name} className="col-md-6 col-xxl-4">
          <LabTrend name={name} results={groups.get(name)} />
        </div>
      ))}
    </div>
  )
}
