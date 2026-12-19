import PageHeader from '../components/PageHeader'
import LumiChatBox from '../components/LumiChatBox'
import { t } from '../i18n'

export default function LumiChat() {
  return (
    <>
      <PageHeader title={t('Zapytaj Lumi')} subtitle={t('Pomocnik oparty na zasadach medycznych i danych z Twojego konta.')} />
      <div className="rc-card lumi-page"><LumiChatBox /></div>
    </>
  )
}
