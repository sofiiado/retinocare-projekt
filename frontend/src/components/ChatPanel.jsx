import { useEffect, useRef, useState } from 'react'
import api from '../api/client'
import { useAuth } from '../hooks/useAuth'
import AuthImage from './AuthImage'
import EmptyState from './EmptyState'
import { useToast } from '../hooks/useToast'
import { formatDateTime } from '../utils/dates'
import { apiError } from '../utils/errors'
import { filenameFrom, formatSize, saveFile } from '../utils/download'
import { loadFile } from '../utils/photoCache'
import { t } from '../i18n'

const POLL_MS = 15000
const MAX_ATTACHMENT_MB = 10
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,.pdf'

function Attachment({ message }) {
  const notify = useToast()
  const path = `/messages/${message.id}/attachment`

  async function openImage() {
    try {
      window.open(await loadFile(path), '_blank', 'noopener')
    } catch {
      notify(t('Nie udało się otworzyć zdjęcia'), 'danger')
    }
  }

  async function download() {
    try {
      const res = await api.get(path, { responseType: 'blob' })
      saveFile(res.data, filenameFrom(res, message.attachment_name))
    } catch (err) {
      notify(apiError(err, t('Nie udało się pobrać pliku')), 'danger')
    }
  }

  if (message.attachment_type === 'image/jpeg') {
    return (
      <button type="button" className="chat-image" onClick={openImage} title={t('Otwórz w pełnym rozmiarze')}>
        <AuthImage path={path} alt={message.attachment_name} />
      </button>
    )
  }
  return (
    <button type="button" className="chat-file" onClick={download} title={t('Pobierz')}>
      <i className="bi bi-file-earmark-pdf" />
      <span className="text-truncate">{message.attachment_name}</span>
      <small>{formatSize(message.attachment_size)}</small>
    </button>
  )
}

export default function ChatPanel({ treatmentId, onRead }) {
  const { user } = useAuth()
  const notify = useToast()
  const [messages, setMessages] = useState(null)
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [sending, setSending] = useState(false)
  const bottom = useRef(null)
  const picker = useRef(null)

  useEffect(() => {
    let active = true
    const load = () => api.get(`/treatments/${treatmentId}/messages`)
      .then((r) => { if (active) { setMessages(r.data); onRead?.() } })
      .catch(() => {})
    load()
    const timer = setInterval(load, POLL_MS)
    return () => { active = false; clearInterval(timer) }
  }, [treatmentId, onRead])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [messages?.length])

  function choose(e) {
    const chosen = e.target.files[0]
    e.target.value = ''
    if (!chosen) return
    if (chosen.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      notify(t('Załącznik może mieć najwyżej {mb} MB', { mb: MAX_ATTACHMENT_MB }), 'danger')
      return
    }
    setFile(chosen)
  }

  async function send(e) {
    e.preventDefault()
    if (!text.trim() && !file) return
    setSending(true)
    try {
      let res
      if (file) {
        const form = new FormData()
        form.append('file', file)
        form.append('body', text)
        res = await api.post(`/treatments/${treatmentId}/messages/attachment`, form)
      } else {
        res = await api.post(`/treatments/${treatmentId}/messages`, { body: text })
      }
      setMessages([...messages, res.data])
      setText('')
      setFile(null)
      onRead?.()
    } catch (err) {
      notify(apiError(err, t('Nie udało się wysłać wiadomości')), 'danger')
    } finally {
      setSending(false)
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) send(e)
  }

  return (
    <div className="chat">
      <div className="chat-messages">
        {messages === null ? null : messages.length === 0 ? (
          <EmptyState icon="chat-dots" title={t('Brak wiadomości')}>
            {user.role === 'patient'
              ? t('Napisz do lekarza, jeśli masz pytanie o leczenie. W nagłych sytuacjach dzwoń pod 112.')
              : t('Napisz do pacjenta, np. z zaleceniami po wynikach badań.')}
          </EmptyState>
        ) : messages.map((m) => (
          <div key={m.id} className={`chat-bubble ${m.sender_id === user.id ? 'mine' : ''}`}>
            {m.by_substitute && <div className="chat-sender">{m.sender_name} · {t('zastępstwo')}</div>}
            {m.attachment_name && <Attachment message={m} />}
            {m.body && <div style={{ whiteSpace: 'pre-line' }}>{m.body}</div>}
            <div className="chat-meta">
              {formatDateTime(m.created_at)}
              {m.sender_id === user.id && m.read_at && <i className="bi bi-check2-all ms-1" title={t('Przeczytana')} />}
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {file && (
        <div className="chat-pending">
          <i className={`bi bi-${file.type === 'application/pdf' ? 'file-earmark-pdf' : 'image'}`} />
          <span className="text-truncate">{file.name}</span>
          <small className="text-muted">{formatSize(file.size)}</small>
          <button type="button" className="btn-close btn-sm ms-auto" aria-label={t('Usuń załącznik')} onClick={() => setFile(null)} />
        </div>
      )}
      <form onSubmit={send} className="chat-form">
        <input ref={picker} type="file" accept={ACCEPT} hidden onChange={choose} />
        <button type="button" className="btn btn-light" onClick={() => picker.current.click()}
          title={t('Dołącz zdjęcie lub PDF')} aria-label={t('Dołącz zdjęcie lub PDF')}>
          <i className="bi bi-paperclip" />
        </button>
        <textarea className="form-control" rows="2" maxLength={2000}
          placeholder={file ? t('Dodaj opis (opcjonalnie)…') : t('Napisz wiadomość… (Enter - wyślij)')}
          value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} />
        <button className="btn btn-primary" disabled={sending || (!text.trim() && !file)} aria-label={t('Wyślij')}>
          {sending ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-send" />}
        </button>
      </form>
      <div className="form-text mt-1">{t('Zdjęcie (JPG, PNG, WEBP) lub PDF do {mb} MB. Ze zdjęć usuwamy dane o lokalizacji.', { mb: MAX_ATTACHMENT_MB })}</div>
    </div>
  )
}
