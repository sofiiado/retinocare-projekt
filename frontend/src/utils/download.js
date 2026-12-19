import { getLocale } from '../i18n'

export function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const filenameFrom = (res, fallback) =>
  res.headers['content-disposition']?.match(/filename="(.+)"/)?.[1] ?? fallback

export function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`
  return `${(bytes / 1024 / 1024).toLocaleString(getLocale(), { maximumFractionDigits: 1 })} MB`
}
