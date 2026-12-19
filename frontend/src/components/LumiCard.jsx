import { Link } from 'react-router-dom'
import { useSymptomCatalog } from '../hooks/useSymptomCatalog'
import { hintIcon, hintText, openLumi } from '../utils/lumi'
import { t } from '../i18n'
import LumiMascot from './LumiMascot'

export default function LumiCard({ lumi, limit = 5, title = 'Lumi przypomina' }) {
  const catalog = useSymptomCatalog()
  const hints = lumi?.hints ?? []
  return (
    <div className="rc-card rc-lumi-card h-100">
      <div className="d-flex align-items-center gap-2 mb-3">
        <LumiMascot size={44} mood="wink" />
        <div>
          <div className="rc-card-title mb-0">{t(title)}</div>
          <div className="small text-muted">{t('Na podstawie Twoich danych w RetinoCare')}</div>
        </div>
      </div>
      {hints.slice(0, limit).map((h, i) => {
        const { text, sub } = hintText(h, catalog)
        const body = (
          <>
            <i className={`bi bi-${hintIcon(h.code)}`} />
            <span>
              <span className="rc-hint-text d-block">{text}</span>
              {sub && <span className="rc-hint-sub d-block">{sub}</span>}
            </span>
          </>
        )
        return h.link
          ? <Link key={i} to={h.link} className={`rc-hint level-${h.level}`}>{body}</Link>
          : <div key={i} className={`rc-hint level-${h.level}`}>{body}</div>
      })}
      <button type="button" className="btn btn-sm btn-ink mt-1" onClick={openLumi}><i className="bi bi-chat-heart me-1" />{t('Zapytaj Lumi')}</button>
    </div>
  )
}
