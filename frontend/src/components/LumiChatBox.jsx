import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import { useLumi } from '../hooks/useLumi'
import { useSymptomCatalog } from '../hooks/useSymptomCatalog'
import Loading from './Loading'
import LumiMascot from './LumiMascot'
import { answer, detectIntent, DISCLAIMER, QUICK } from '../utils/lumi'
import { t } from '../i18n'

export default function LumiChatBox({ onNavigate }) {
  const { user } = useAuth()
  const lumi = useLumi()
  const catalog = useSymptomCatalog()
  const [alerts, setAlerts] = useState([])
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    if (user.role === 'doctor') api.get('/alerts').then((r) => setAlerts(r.data)).catch(() => {})
  }, [user.role])

  useEffect(() => { endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' }) }, [messages])

  if (!lumi) return <Loading />

  const data = { ...lumi, alerts }

  function ask(question, intent) {
    const found = intent ? { intent } : detectIntent(question, lumi.facts)
    setMessages((list) => [...list, { mine: true, text: question }, { mine: false, ...answer({ ...found, text: question }, data, catalog) }])
  }

  function submit(e) {
    e.preventDefault()
    const q = text.trim()
    if (!q) return
    setText('')
    ask(q)
  }

  return (
    <div className="lumi-chat">
      <div className="lumi-messages" aria-live="polite">
        <Bubble message={answer({ intent: 'help' }, data, catalog)} onNavigate={onNavigate} />
        {messages.map((m, i) => <Bubble key={i} message={m} onNavigate={onNavigate} />)}
        <div ref={endRef} />
      </div>
      <div className="lumi-quick">
        {QUICK[user.role].map((q) => (
          <button key={q.intent} type="button" onClick={() => ask(t(q.label), q.intent)}>{t(q.label)}</button>
        ))}
      </div>
      <form className="lumi-form" onSubmit={submit}>
        <input className="form-control" value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
          placeholder={t('Zadaj pytanie, np. „co na suche usta?”')} aria-label={t('Pytanie do Lumi')} />
        <button className="btn btn-ink px-3" aria-label={t('Wyślij')}><i className="bi bi-send" /></button>
      </form>
      <div className="lumi-disclaimer">{t(DISCLAIMER)}</div>
    </div>
  )
}

function Bubble({ message, onNavigate }) {
  if (message.mine) {
    return <div className="lumi-row mine"><div className="lumi-bubble">{message.text}</div></div>
  }
  return (
    <div className="lumi-row">
      <LumiMascot size={36} />
      <div className="lumi-bubble">
        {message.text}
        {message.warning && <div className="lumi-warn"><i className="bi bi-exclamation-triangle me-1" />{message.warning}</div>}
        {message.links?.length > 0 && (
          <div>
            {message.links.map((l) => (
              <Link key={l.to + l.label} to={l.to} className="btn btn-sm btn-light" onClick={onNavigate}>{l.label}</Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
