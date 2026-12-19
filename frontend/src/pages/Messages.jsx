import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import PageHeader from '../components/PageHeader'
import SubstituteNotice from '../components/SubstituteNotice'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'
import ChatPanel from '../components/ChatPanel'
import { formatDateTime } from '../utils/dates'
import { t, ts } from '../i18n'

export default function Messages() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState(null)

  const load = useCallback(() => {
    api.get('/messages/conversations')
      .then((r) => {
        setList(r.data)
        window.dispatchEvent(new Event('rc:refresh-badges'))
      })
      .catch(() => setList([]))
  }, [])
  useEffect(() => { load() }, [load])

  if (list === null) return <Loading />

  const selectedId = Number(params.get('t')) || list[0]?.treatment_id
  const selected = list.find((c) => c.treatment_id === selectedId)
  const subtitle = user.role === 'patient'
    ? t('Rozmowa z lekarzem prowadzącym. W nagłych sytuacjach dzwoń pod 112.')
    : t('Rozmowy z pacjentami.')

  if (list.length === 0) {
    return (
      <>
        <PageHeader title={t('Wiadomości')} subtitle={subtitle} />
        <div className="rc-card">
          <EmptyState icon="chat-dots" title={t('Brak rozmów')}>
            {t('Rozmowa pojawi się, gdy powstanie plan leczenia.')}
          </EmptyState>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('Wiadomości')} subtitle={subtitle} />
      {user.role === 'patient' && <SubstituteNotice />}
      <div className="row g-4">
        {list.length > 1 && (
          <div className="col-lg-4">
            <div className="rc-card p-2">
              {list.map((c) => (
                <button key={c.treatment_id} type="button"
                  className={`conversation ${c.treatment_id === selectedId ? 'active' : ''}`}
                  onClick={() => setParams({ t: c.treatment_id })}>
                  <div className="d-flex justify-content-between gap-2">
                    <span className="fw-semibold">{c.other_name}</span>
                    {c.unread > 0 && <span className="badge rounded-pill text-bg-danger">{c.unread}</span>}
                  </div>
                  <div className="small text-muted text-truncate">{c.last_body ? ts(c.last_body) : t('brak wiadomości')}</div>
                  {c.last_at && <div className="small text-muted">{formatDateTime(c.last_at)}</div>}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className={list.length > 1 ? 'col-lg-8' : 'col-12'}>
          <div className="rc-card">
            <div className="rc-card-title">
              <i className="bi bi-chat-dots" />{selected?.other_name}
              {selected?.treatment_status === 'finished' && <span className="badge text-bg-light">{t('leczenie zakończone')}</span>}
            </div>
            {selected && <ChatPanel key={selected.treatment_id} treatmentId={selected.treatment_id} onRead={load} />}
          </div>
        </div>
      </div>
    </>
  )
}
