import { Fragment, useState } from 'react'
import { LanguageContext } from './hooks/useLanguage'
import { getLanguage, setLanguage as storeLanguage } from './i18n'

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getLanguage)

  function setLanguage(code) {
    storeLanguage(code)
    setLanguageState(code)
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <Fragment key={language}>{children}</Fragment>
    </LanguageContext.Provider>
  )
}
