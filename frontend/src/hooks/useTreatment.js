import { useEffect, useState } from 'react'
import api from '../api/client'

export function usePatientTreatment(enabled = true) {
  const [treatment, setTreatment] = useState(undefined)

  useEffect(() => {
    if (!enabled) return
    api.get('/treatments')
      .then((r) => setTreatment(r.data.find((t) => t.status === 'active') ?? r.data[0] ?? null))
      .catch(() => setTreatment(null))
  }, [enabled])

  return treatment
}

export function useTreatmentRecords(treatmentId) {
  const [symptoms, setSymptoms] = useState([])
  const [labs, setLabs] = useState([])
  const [doses, setDoses] = useState([])
  const [intakes, setIntakes] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!treatmentId) return
    Promise.all([
      api.get(`/treatments/${treatmentId}/symptoms`),
      api.get(`/treatments/${treatmentId}/labs`),
      api.get(`/treatments/${treatmentId}/doses`),
      api.get(`/treatments/${treatmentId}/intakes`),
    ]).then(([s, l, d, i]) => {
      setSymptoms(s.data)
      setLabs(l.data)
      setDoses(d.data)
      setIntakes(i.data)
      setLoaded(true)
    })
  }, [treatmentId])

  return { symptoms, setSymptoms, labs, setLabs, doses, setDoses, intakes, setIntakes, loaded }
}
