import { useEffect, useState } from 'react'
import api from '../api/client'
import PageHeader from '../components/PageHeader'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'
import { formatDateTime } from '../utils/dates'
import { t } from '../i18n'

export default function AdminAudit() {
  const [audit, setAudit] = useState(null)
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    api.get('/audit').then((r) => setAudit(r.data))
    api.get('/users').then((r) => setUsers(r.data))
  }, [])

  const userLabel = (id) => {
    if (id === null) return <span className="text-muted">{t('system')}</span>
    const u = users.find((x) => x.id === id)
    return u ? u.email : `#${id}`
  }

  if (audit === null) return <Loading />
  const q = query.trim().toLowerCase()
  const visible = audit.filter((a) => {
    const email = users.find((x) => x.id === a.user_id)?.email ?? ''
    return !q || `${a.action} ${email}`.toLowerCase().includes(q)
  })

  return (
    <>
      <PageHeader title={t('Log audytowy')} subtitle={t('Ostatnie 200 operacji w systemie, od najnowszej. Opisy operacji są zapisywane po polsku.')}>
        <input className="form-control" style={{ width: 260 }} placeholder={t('Filtruj…')}
          value={query} onChange={(e) => setQuery(e.target.value)} />
      </PageHeader>
      <div className="rc-card">
        {visible.length === 0 ? (
          <EmptyState icon="shield-check" title={audit.length === 0 ? t('Log jest pusty') : t('Brak pasujących wpisów')} />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead><tr><th>{t('Czas')}</th><th>{t('Użytkownik')}</th><th>{t('Akcja')}</th></tr></thead>
              <tbody>
                {visible.map((a) => (
                  <tr key={a.id}>
                    <td className="text-nowrap text-muted">{formatDateTime(a.created_at)}</td>
                    <td>{userLabel(a.user_id)}</td>
                    <td>{a.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
