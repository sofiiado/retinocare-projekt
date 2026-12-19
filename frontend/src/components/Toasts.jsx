import { useCallback, useState } from 'react'
import { ToastContext } from '../hooks/useToast'
import { t } from '../i18n'

let nextId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((list) => list.filter((toast) => toast.id !== id)), [])

  const notify = useCallback((message, variant = 'success') => {
    const id = nextId++
    setToasts((list) => [...list, { id, message, variant }])
    setTimeout(() => dismiss(id), 3500)
  }, [dismiss])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="rc-toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`rc-toast ${toast.variant}`} role="status">
            <i className={`bi ${toast.variant === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'}`} />
            <span>{toast.message}</span>
            <button onClick={() => dismiss(toast.id)} aria-label={t('Zamknij')}><i className="bi bi-x-lg" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
