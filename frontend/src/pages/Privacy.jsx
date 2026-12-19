import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import LanguageSelect from '../components/LanguageSelect'
import { getLanguage, t } from '../i18n'

const SECTIONS = [
  {
    title: '1. Administrator danych',
    text: 'Administratorem danych jest podmiot prowadzący aplikację RetinoCare (placówka medyczna, w której jesteś leczony/leczona). W sprawach danych osobowych skontaktuj się z administratorem aplikacji.',
  },
  {
    title: '2. Jakie dane przetwarzamy',
    items: [
      'dane konta: imię, nazwisko, adres e-mail, rola; u lekarzy - numer prawa wykonywania zawodu;',
      'dane o zdrowiu: plan leczenia i dawki, dziennik objawów i leku, wyniki badań, ankiety samopoczucia, potwierdzenia programu zapobiegania ciąży, zdjęcia skóry, wizyty kontrolne, wiadomości z lekarzem i ich załączniki;',
      'dane techniczne: log operacji (m.in. logowania i adres IP przy nieudanym logowaniu).',
    ],
  },
  {
    title: '3. Cel i podstawa prawna',
    text: 'Dane przetwarzamy, aby prowadzić i monitorować leczenie oraz umożliwić kontakt z lekarzem prowadzącym. Dane o zdrowiu przetwarzamy na podstawie Twojej wyraźnej zgody (art. 9 ust. 2 lit. a RODO) oraz w celu świadczenia opieki zdrowotnej (art. 9 ust. 2 lit. h RODO). Dane konta - w celu świadczenia usługi (art. 6 ust. 1 lit. b RODO). Log operacji - w prawnie uzasadnionym interesie bezpieczeństwa systemu (art. 6 ust. 1 lit. f RODO).',
  },
  {
    title: '4. Kto ma dostęp do danych',
    text: 'Twoje dane medyczne widzi tylko lekarz, pod którego opieką jesteś (dołączenie kodem zaproszenia lub przypisanie przez administratora), a na czas jego nieobecności - wskazany lekarz zastępujący. Administrator systemu zarządza kontami, ale nie przegląda danych medycznych. Notatki lekarza z wizyt są częścią dokumentacji prowadzonej przez lekarza. Dane nie są sprzedawane ani przekazywane do celów marketingowych.',
  },
  {
    title: '5. Jak długo przechowujemy dane',
    text: 'Dane konta - do czasu jego usunięcia. Dokumentację medyczną przechowujemy przez okres wymagany przepisami (co do zasady 20 lat, ustawa o prawach pacjenta i Rzeczniku Praw Pacjenta). Dlatego konto z historią leczenia po prośbie o usunięcie zostaje trwale dezaktywowane, a nie skasowane.',
  },
  {
    title: '6. Twoje prawa',
    items: [
      'dostęp do danych i ich kopia - przycisk „Pobierz moje dane” w zakładce „Moje konto”;',
      'przenoszenie danych - eksport w formacie JSON;',
      'sprostowanie danych - poprawianie wpisów w dzienniku lub kontakt z lekarzem;',
      'usunięcie danych - przycisk „Usuń konto” w zakładce „Moje konto” (z ograniczeniem opisanym w pkt 5);',
      'cofnięcie zgody w dowolnym momencie - bez wpływu na zgodność z prawem wcześniejszego przetwarzania;',
      'skarga do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).',
    ],
  },
  {
    title: '7. Bezpieczeństwo',
    text: 'Połączenie jest szyfrowane (HTTPS), hasła są przechowywane w postaci zaszyfrowanego skrótu, a logowanie można zabezpieczyć dodatkowym kodem z telefonu. Zdjęcia skóry i załączniki są dostępne tylko po zalogowaniu, a zdjęcia zapisywane bez metadanych (np. lokalizacji). Aplikacja zainstalowana na telefonie nie zapisuje danych medycznych na urządzeniu.',
  },
  {
    title: '8. Pliki cookies i pamięć przeglądarki',
    text: 'Aplikacja nie używa plików cookies do śledzenia ani reklam. W pamięci przeglądarki zapisuje tylko token logowania (usuwany po wylogowaniu) oraz wybrany motyw i język. Przy logowaniu przez Google obowiązuje też polityka prywatności Google.',
  },
]

export default function Privacy() {
  return (
    <div className="container py-4 privacy-page">
      <div className="d-flex justify-content-between align-items-center mb-4"><Logo /><LanguageSelect /></div>
      <h1 className="mb-1">{t('Polityka prywatności')}</h1>
      <p className="text-muted">{t('Jak RetinoCare przetwarza Twoje dane osobowe, w tym dane o zdrowiu.')}</p>
      {getLanguage() !== 'pl' && (
        <div className="alert alert-light border small">{t('Tłumaczenie informacyjne - w razie rozbieżności wiążąca jest wersja polska.')}</div>
      )}

      {SECTIONS.map((section) => (
        <section key={section.title}>
          <h2>{t(section.title)}</h2>
          {section.text && <p>{t(section.text)}</p>}
          {section.items && <ul>{section.items.map((item) => <li key={item}>{t(item)}</li>)}</ul>}
        </section>
      ))}

      <p className="mt-4"><Link to="/"><i className="bi bi-arrow-left me-1" aria-hidden="true" />{t('Wróć do strony głównej')}</Link></p>
    </div>
  )
}
