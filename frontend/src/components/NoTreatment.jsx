import { useEffect, useState } from 'react'
import api from '../api/client'
import EmptyState from './EmptyState'
import JoinDoctor from './JoinDoctor'
import { t } from '../i18n'

export default function NoTreatment() {
  const [doctors, setDoctors] = useState(null)
  const load = () => api.get('/my-doctors').then((r) => setDoctors(r.data)).catch(() => setDoctors([]))
  useEffect(() => { load() }, [])

  if (doctors === null) return null
  if (doctors.length === 0) {
    return (
      <div className="rc-card">
        <EmptyState icon="person-plus" title={t('Dołącz do swojego lekarza')}>
          {t('Wpisz kod zaproszenia, który dostałeś(-aś) od lekarza. Dzięki temu lekarz zobaczy Cię na liście pacjentów i przygotuje plan leczenia.')}
        </EmptyState>
        <div className="d-flex justify-content-center pb-3"><JoinDoctor onJoined={load} /></div>
      </div>
    )
  }
  const names = doctors.map((d) => `dr ${d.first_name} ${d.last_name}`).join(', ')
  return (
    <div className="rc-card">
      <EmptyState icon="hourglass-split" title={t('Brak planu leczenia')}>
        {t('Jesteś pod opieką: {names}. Gdy lekarz utworzy plan leczenia, zobaczysz go tutaj razem z dziennikiem objawów i wynikami badań.', { names })}
      </EmptyState>
    </div>
  )
}
