import { Chart as ChartJS } from 'chart.js'

const PALETTES = {
  light: {
    series: ['#e8692c', '#6b55a3', '#8a4317', '#c79a00', '#d14d6b', '#b07c9e'],
    primary: '#e8692c', danger: '#b3341f', bar: '#f27d3d', text: '#6e6177', grid: 'rgba(46, 34, 56, 0.07)',
    normFill: 'rgba(242, 125, 61, 0.12)', normLine: 'rgba(196, 84, 27, 0.5)',
  },
  dark: {
    series: ['#ff9a5c', '#b9a3ee', '#e3b48f', '#f0c05a', '#ff8aa5', '#d6a8c8'],
    primary: '#ff9a5c', danger: '#ff8a73', bar: '#f27d3d', text: '#b3a7ba', grid: 'rgba(244, 238, 246, 0.09)',
    normFill: 'rgba(255, 154, 92, 0.14)', normLine: 'rgba(255, 154, 92, 0.55)',
  },
}

export const chartPalette = (theme) => PALETTES[theme] ?? PALETTES.light

export function applyChartTheme(theme) {
  const palette = chartPalette(theme)
  ChartJS.defaults.color = palette.text
  ChartJS.defaults.borderColor = palette.grid
}
