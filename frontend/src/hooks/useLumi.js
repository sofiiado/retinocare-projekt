import { useEffect, useState } from 'react'
import api from '../api/client'

export function useLumi() {
  const [data, setData] = useState(null)

  useEffect(() => {
    const load = () => api.get('/lumi').then((r) => setData(r.data)).catch(() => {})
    load()
    window.addEventListener('rc:refresh-badges', load)
    return () => window.removeEventListener('rc:refresh-badges', load)
  }, [])

  return data
}
