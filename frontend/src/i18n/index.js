import en from './en'
import uk from './uk'

export const LANGUAGES = [
  { code: 'pl', label: 'Polski', locale: 'pl-PL' },
  { code: 'en', label: 'English', locale: 'en-GB' },
  { code: 'uk', label: 'Українська', locale: 'uk-UA' },
]

const DICTIONARIES = { en, uk }
const STORAGE_KEY = 'language'

function initialLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (LANGUAGES.some((l) => l.code === stored)) return stored
  } catch {
  }
  const preferred = (navigator.languages ?? [navigator.language]).map((l) => l?.slice(0, 2).toLowerCase())
  return preferred.find((code) => code === 'pl' || code === 'uk') ?? (preferred.includes('en') ? 'en' : 'pl')
}

let current = initialLanguage()
document.documentElement.lang = current

export const getLanguage = () => current
export const getLocale = () => LANGUAGES.find((l) => l.code === current).locale

export function setLanguage(code) {
  current = code
  document.documentElement.lang = code
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
  }
}

const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? vars[key] : m)) : text)

export function t(text, vars) {
  const translated = current === 'pl' ? text : DICTIONARIES[current].texts[text]
  return fill(typeof translated === 'string' ? translated : text, vars)
}

export function tn(n, forms) {
  const category = new Intl.PluralRules(getLocale()).select(n)
  if (current === 'pl') return fill(forms[category] ?? forms.many, { n })
  const entry = DICTIONARIES[current].texts[forms.one]
  if (entry && typeof entry === 'object') return fill(entry[category] ?? entry.other ?? entry.many, { n })
  return fill(forms[category] ?? forms.many, { n })
}

export function ts(text) {
  if (current === 'pl' || !text) return text
  const { texts, patterns } = DICTIONARIES[current]
  if (typeof texts[text] === 'string') return texts[text]
  for (const [pattern, replacement] of patterns) {
    const match = text.match(pattern)
    if (match) return replacement.replace(/\$(\d)/g, (_, i) => ts(match[Number(i)]))
  }
  return text
}
