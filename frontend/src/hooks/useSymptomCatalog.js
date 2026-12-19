import { useEffect, useState } from 'react'
import api from '../api/client'

let request = null

export function useSymptomCatalog() {
  const [catalog, setCatalog] = useState({ symptoms: [], other: 'Inny objaw', tips: {}, disclaimer: '' })

  useEffect(() => {
    request ??= api.get('/catalog/symptoms').then((r) => r.data)
    request.then(setCatalog).catch(() => { request = null })
  }, [])

  return catalog
}
