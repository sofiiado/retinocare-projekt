import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ThemeContext } from './hooks/useTheme'
import { applyChartTheme } from './utils/chartColors'

const STORAGE_KEY = 'theme'
const STATUS_BAR = { light: '#fbf7f4', dark: '#17131c' }
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

function storedPreference() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(storedPreference)
  const [systemDark, setSystemDark] = useState(() => darkQuery.matches)
  const chosen = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
  const theme = useLocation().pathname.startsWith('/report/') ? 'light' : chosen

  useEffect(() => {
    const onChange = (e) => setSystemDark(e.matches)
    darkQuery.addEventListener('change', onChange)
    return () => darkQuery.removeEventListener('change', onChange)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', STATUS_BAR[theme])
    applyChartTheme(theme)
  }, [theme])

  function setPreference(value) {
    setPreferenceState(value)
    try {
      if (value === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, value)
    } catch {
    }
  }

  return (
    <ThemeContext.Provider value={{ preference, theme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  )
}
