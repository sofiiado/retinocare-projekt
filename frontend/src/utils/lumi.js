import { formatDate, formatDateTime, today } from './dates'
import { formatVisitTime } from './visits'
import { t, tn, ts } from '../i18n'

export const TASK_LABEL = {
  mood: 'Ankieta samopoczucia',
  pregnancy: 'Test ciążowy i potwierdzenie antykoncepcji',
  labs: 'Badania kontrolne',
  visit: 'Wizyta kontrolna',
}

const HINT_ICON = {
  task_overdue: 'exclamation-circle', task_soon: 'calendar-event', dose_unrecorded: 'capsule',
  diary_missing: 'journal-plus', lab_out_of_range: 'clipboard2-pulse', symptom_tip: 'lightbulb',
  visit_soon: 'calendar-check', unread_messages: 'chat-dots', target_near: 'flag', all_good: 'emoji-smile',
  no_treatment: 'hourglass-split', treatment_finished: 'check2-circle', urgent_alerts: 'exclamation-triangle',
  new_alerts: 'bell', visits_to_complete: 'pencil-square', visits_today: 'calendar-day',
  doctor_all_clear: 'emoji-smile', pending_doctors: 'person-check', admin_all_clear: 'emoji-smile',
}

export const hintIcon = (code) => HINT_ICON[code] ?? 'stars'

const messagesText = (count) => tn(count, {
  one: 'Masz {n} nieprzeczytaną wiadomość.',
  few: 'Masz {n} nieprzeczytane wiadomości.',
  many: 'Masz {n} nieprzeczytanych wiadomości.',
})

export function hintText(hint, catalog) {
  const p = hint.params
  switch (hint.code) {
    case 'no_treatment': return { text: t('Gdy lekarz założy Twój plan leczenia, podpowiem Ci tu, co i kiedy zrobić.') }
    case 'treatment_finished': return { text: t('Twoje leczenie jest zakończone. Historia i raport są nadal dostępne.') }
    case 'task_overdue': return { text: t('{task}: termin minął {date}.', { task: t(TASK_LABEL[p.task]), date: formatDate(p.date) }) }
    case 'task_soon': return {
      text: p.date === today()
        ? t('{task}: termin dzisiaj.', { task: t(TASK_LABEL[p.task]) })
        : t('{task}: termin {date}.', { task: t(TASK_LABEL[p.task]), date: formatDate(p.date) }),
    }
    case 'dose_unrecorded': return { text: t('Nie zaznaczono jeszcze dzisiejszej dawki ({dose} mg).', { dose: p.dose }) }
    case 'diary_missing': return { text: t('Dodaj dzisiejszy wpis w dzienniku objawów - lekarz zobaczy, jak się czujesz.') }
    case 'lab_out_of_range': return {
      text: t('{name}: {value} {unit} - poza normą ({range}).', { name: ts(p.name), value: p.value, unit: p.unit, range: p.range }),
      sub: t('Lekarz widzi ten wynik. Jeśli masz pytania, napisz do niego.'),
    }
    case 'symptom_tip': {
      const tip = catalog?.tips?.[p.symptom]
      return {
        text: t('{symptom}: nasilenie {severity}/5', { symptom: ts(p.symptom), severity: p.severity }),
        sub: tip ? ts(tip.tip) : t('Opisz objaw lekarzowi w wiadomości.'),
      }
    }
    case 'visit_soon': return { text: t('Wizyta kontrolna {date} o {time}.', { date: formatDate(p.date), time: p.time }) }
    case 'unread_messages': return { text: messagesText(p.count) }
    case 'target_near': return { text: t('Masz już {percent}% docelowej dawki skumulowanej. O zakończeniu leczenia zdecyduje lekarz.', { percent: p.percent }) }
    case 'all_good': return { text: t('Wszystko na bieżąco. Tak trzymaj!') }
    case 'urgent_alerts': return { text: t('Pilne alerty: {count} (pacjenci: {patients}).', p) }
    case 'new_alerts': return { text: t('Nowe alerty: {count} (pacjenci: {patients}).', p) }
    case 'visits_to_complete': return { text: t('Wizyty do uzupełnienia: {count}.', p) }
    case 'visits_today': return { text: t('Wizyty dzisiaj: {count}.', p) }
    case 'doctor_all_clear': return { text: t('Brak nowych alertów - wszyscy pacjenci są pod kontrolą.') }
    case 'pending_doctors': return { text: t('Lekarze czekający na zatwierdzenie konta: {count}.', p) }
    case 'admin_all_clear': return { text: t('Brak kont do zatwierdzenia.') }
    default: return { text: hint.code }
  }
}

export const openLumi = () => window.dispatchEvent(new Event('rc:open-lumi'))


const NOTE_ICON = {
  task: 'calendar-event', visit: 'calendar-check', message: 'chat-dots', alert: 'exclamation-triangle',
  visit_to_complete: 'pencil-square', pending_doctor: 'person-check',
}

export const noteIcon = (kind) => NOTE_ICON[kind] ?? 'bell'

export function noteText(note) {
  const p = note.params
  switch (note.kind) {
    case 'task': return p.overdue
      ? t('{task}: termin minął', { task: t(TASK_LABEL[p.task]) })
      : t('{task}: termin dzisiaj', { task: t(TASK_LABEL[p.task]) })
    case 'visit': return note.date.slice(0, 10) === today()
      ? t('Wizyta kontrolna dzisiaj o {time}', p)
      : t('Wizyta kontrolna jutro o {time}', p)
    case 'message': return t('{name}: nowe wiadomości ({count})', p)
    case 'alert': return `${p.name}: ${ts(p.message)}` + (p.count > 1 ? ` ${t('(+{n} więcej)', { n: p.count - 1 })}` : '')
    case 'visit_to_complete': return t('Uzupełnij notatkę z wizyty: {name}', p)
    case 'pending_doctor': return t('Nowy lekarz czeka na zatwierdzenie: {name}', p)
    default: return note.kind
  }
}

export function noteTime(note) {
  if (note.kind === 'visit' || note.kind === 'visit_to_complete') return formatVisitTime(note.date)
  return note.date.length > 10 ? formatDateTime(note.date) : formatDate(note.date)
}


export const DISCLAIMER = 'Lumi podpowiada na podstawie danych z aplikacji, ale nie zastępuje lekarza. W nagłym przypadku dzwoń pod 112.'

export const QUICK = {
  patient: [
    { intent: 'dose', label: 'Jaka jest moja dzisiejsza dawka?' },
    { intent: 'schedule', label: 'Kiedy mam kolejne badania?' },
    { intent: 'labs', label: 'Jakie są moje ostatnie wyniki?' },
    { intent: 'symptoms', label: 'Co pomoże na moje objawy?' },
    { intent: 'progress', label: 'Ile dni leczenia zostało?' },
    { intent: 'visit', label: 'Kiedy mam wizytę?' },
  ],
  doctor: [
    { intent: 'alerts', label: 'Którzy pacjenci wymagają uwagi?' },
    { intent: 'visits', label: 'Jakie wizyty mam do uzupełnienia?' },
    { intent: 'messages', label: 'Czy mam nowe wiadomości?' },
    { intent: 'patients', label: 'Ilu mam pacjentów?' },
  ],
  admin: [
    { intent: 'pending', label: 'Ilu lekarzy czeka na zatwierdzenie?' },
    { intent: 'users', label: 'Ilu jest użytkowników?' },
    { intent: 'stats', label: 'Gdzie znajdę statystyki?' },
  ],
}

export const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l')

const KEYWORDS = [
  ['crisis', ['samoboj', 'zabic sie', 'skrzywdzic sie', 'nie chce zyc', 'suicid', 'kill myself', 'self-harm', 'самогуб', 'не хочу жити']],
  ['emergency', ['dusz', 'nie moge oddychac', 'omdl', 'zemdl', 'krwawi', 'bol w klatce', 'obrzek twarzy', 'cant breathe', "can't breathe",
    'faint', 'chest pain', 'задиха', 'непритом', 'біль у грудях']],
  ['pregnancy', ['ciaz', 'antykoncep', 'pregnan', 'contracept', 'вагітн', 'контрацеп']],
  ['visit', ['wizyt', 'visit', 'appointment', 'візит', 'прийом']],
  ['schedule', ['kiedy', 'termin', 'ankiet', 'nastepn', 'when', 'due', 'next', 'survey', 'коли', 'наступн', 'опитуван']],
  ['labs', ['wynik', 'badani', 'alt', 'ast', 'cholest', 'trojgli', 'lipid', 'result', 'blood', 'аналіз', 'результат']],
  ['dose', ['dawk', 'leku', 'leki', 'tablet', 'kapsul', 'pominel', 'pominal', 'dose', 'pill', 'medic', 'capsule', 'missed', 'доз', 'ліки', 'таблет', 'капсул']],
  ['progress', ['postep', 'dzien', 'ile jeszcze', 'zostal', 'koniec', 'skumul', 'progress', 'how long', 'left', 'cumulative', 'прогрес', 'день', 'залиш']],
  ['symptoms', ['objaw', 'swedz', 'sucha', 'suche', 'bol', 'pieczen', 'symptom', 'itch', 'dry', 'pain', 'симптом', 'сух', 'біль', 'свербі']],
  ['alerts', ['alert', 'uwag', 'pilne', 'pilni', 'urgent', 'attention', 'тривог', 'терміно', 'увага']],
  ['visits', ['uzupelni', 'complete', 'notatk', 'note', 'заповн']],
  ['messages', ['wiadomo', 'napisz', 'lekarz', 'message', 'write', 'doctor', 'повідомл', 'лікар', 'написати']],
  ['pending', ['zatwierdz', 'approv', 'pending', 'підтверд']],
  ['users', ['uzytkown', 'kont', 'users', 'accounts', 'користувач', 'акаунт']],
  ['patients', ['pacjent', 'patient', 'пацієнт']],
  ['stats', ['statyst', 'stats', 'statistic', 'статист']],
  ['help', ['pomoc', 'co umiesz', 'czesc', 'hej', 'help', 'hello', 'what can you', 'привіт', 'допомож', 'що вмієш']],
]

export function detectIntent(text, facts) {
  const q = normalize(text)
  for (const lab of facts?.labs ?? []) if (q.includes(normalize(lab.name))) return { intent: 'labs', lab: lab.name }
  for (const [intent, words] of KEYWORDS) if (words.some((w) => q.includes(normalize(w)))) return { intent }
  return { intent: 'unknown' }
}

const MESSAGES_LINK = { patient: '/patient/messages', doctor: '/doctor/messages' }

function symptomTipAnswer(symptom, catalog) {
  const tip = catalog?.tips?.[symptom]
  if (!tip) return null
  return {
    text: `${ts(symptom)}\n${t('Co możesz zrobić:')} ${ts(tip.tip)}`,
    warning: `${t('Skontaktuj się z lekarzem, gdy:')} ${ts(tip.warning)}` + (tip.urgent ? `\n${t('Pilnie:')} ${ts(tip.urgent)}` : ''),
  }
}

export function answer({ intent, lab, text = '' }, data, catalog) {
  const role = data?.role
  const f = data?.facts ?? {}
  const tr = f.treatment
  const ask = { to: MESSAGES_LINK[role], label: t('Napisz do lekarza') }
  const links = []

  if (intent === 'crisis') {
    return {
      text: t('To, co czujesz, jest ważne i nie musisz być z tym sam(a). Porozmawiaj teraz z kimś: zadzwoń pod 116 123 (telefon zaufania) albo 112, jeśli grozi Ci niebezpieczeństwo.'),
      warning: t('Napisz też do swojego lekarza - przy izotretynoinie zmiany nastroju trzeba zgłaszać od razu.'),
      links: role === 'patient' ? [ask] : [],
    }
  }
  if (intent === 'emergency') {
    return {
      text: t('To może być stan nagły. Zadzwoń pod 112 albo jedź na SOR. Nie czekaj na odpowiedź w aplikacji.'),
      links: role === 'patient' ? [ask] : [],
    }
  }
  if (intent === 'help') {
    return {
      text: role === 'patient'
        ? t('Cześć! Jestem Lumi. Podpowiem Ci dzisiejszą dawkę, terminy badań i ankiet, Twoje ostatnie wyniki i co robić przy objawach. Korzystam tylko z danych zapisanych w RetinoCare.')
        : role === 'doctor'
          ? t('Cześć! Jestem Lumi. Pokażę, którzy pacjenci wymagają uwagi, jakie wizyty trzeba uzupełnić i czy masz nowe wiadomości.')
          : t('Cześć! Jestem Lumi. Powiem, ilu lekarzy czeka na zatwierdzenie i ile jest kont w systemie.'),
      links,
    }
  }

  if (role === 'patient') {
    const symptom = (catalog?.symptoms ?? []).find((s) => normalize(text).includes(normalize(s)) || normalize(text).includes(normalize(ts(s))))
    if (symptom && intent !== 'labs') return { ...symptomTipAnswer(symptom, catalog), links: [ask] }
    if (!tr) return { text: t('Nie masz jeszcze planu leczenia. Gdy lekarz go założy, będę mieć dla Ciebie podpowiedzi.'), links }

    switch (intent) {
      case 'dose': {
        const status = tr.dose_today_taken === true ? t('Zaznaczono jako przyjętą.')
          : tr.dose_today_taken === false ? t('Zaznaczono jako pominiętą.') : t('Jeszcze jej nie zaznaczono.')
        return {
          text: `${t('Dzisiejsza dawka według planu: {dose} mg ({drug}).', { dose: tr.dose_today_mg, drug: ts(tr.drug_name) })} ${status}`,
          warning: t('Jeśli pominiesz dawkę, nie bierz podwójnej następnego dnia. Zmiany dawki ustala tylko lekarz.'),
          links: [{ to: '/patient', label: t('Przejdź do dziennika leku') }],
        }
      }
      case 'schedule': {
        const items = f.schedule.filter((i) => i.key !== 'visit')
        if (!items.length) return { text: t('Nie masz teraz zaplanowanych zadań.'), links }
        return {
          text: items.map((i) => `• ${t(TASK_LABEL[i.key] ?? i.title)}: ${formatDate(i.due_date)}${i.overdue ? ` - ${t('po terminie')}` : ''}`).join('\n'),
          links: [{ to: '/patient/labs', label: t('Wyniki badań') }, { to: '/patient/mood', label: t('Samopoczucie') }],
        }
      }
      case 'labs': {
        const list = lab ? f.labs.filter((l) => l.name === lab) : f.labs
        if (!list.length) return { text: t('Nie ma jeszcze wpisanych wyników badań.'), links: [{ to: '/patient/labs', label: t('Dodaj wynik') }] }
        const lines = list.map((l) => `• ${ts(l.name)}: ${l.value} ${l.unit} (${t('norma')} ${l.range}, ${formatDate(l.date)})${l.out_of_range ? ` - ${t('poza normą')}` : ''}`)
        const bad = list.some((l) => l.out_of_range)
        return {
          text: `${t('Twoje ostatnie wyniki:')}\n${lines.join('\n')}`,
          warning: bad ? t('Wynik poza normą widzi Twój lekarz. Nie zmieniaj dawki sam(a) - zapytaj lekarza.') : undefined,
          links: [{ to: '/patient/labs', label: t('Wszystkie wyniki') }, ...(bad ? [ask] : [])],
        }
      }
      case 'symptoms': {
        const recent = f.symptoms.filter((s) => catalog?.tips?.[s.symptom])
        if (!recent.length) {
          return { text: t('W ostatnim tygodniu nie zapisano objawów, do których mam porady. Napisz nazwę objawu, np. „suche usta”.'),
            links: [{ to: '/patient/symptoms', label: t('Dziennik objawów') }] }
        }
        const first = symptomTipAnswer(recent[0].symptom, catalog)
        const others = recent.slice(1, 3).map((s) => ts(s.symptom))
        return {
          text: first.text + (others.length ? `\n\n${t('Mam też porady dla: {list}. Zapytaj o nie.', { list: others.join(', ') })}` : ''),
          warning: first.warning,
          links: [ask],
        }
      }
      case 'progress': {
        const parts = [tr.total_days
          ? t('Dzień {day} z {total} - zostało {left} dni.', { day: tr.day, total: tr.total_days, left: Math.max(0, tr.total_days - tr.day) })
          : t('Dzień {day} leczenia. Lekarz nie ustalił jeszcze daty zakończenia.', { day: tr.day })]
        if (tr.target_mg) parts.push(t('Dawka skumulowana: {done} z {target} mg ({percent}%).', {
          done: tr.cumulative_mg, target: tr.target_mg, percent: Math.round((100 * tr.cumulative_mg) / tr.target_mg) }))
        return { text: parts.join('\n'), links }
      }
      case 'visit':
        return f.next_visit
          ? { text: t('Najbliższa wizyta: {date}.', { date: formatVisitTime(f.next_visit) }), links }
          : { text: t('Nie masz zaplanowanej wizyty. Termin ustala lekarz.'), links: [ask] }
      case 'pregnancy':
        return {
          text: t('W programie zapobiegania ciąży raz w miesiącu potwierdzasz test i antykoncepcję. Izotretynoina jest bardzo szkodliwa dla płodu.'),
          warning: t('Jeśli podejrzewasz ciążę, przerwij lek i od razu skontaktuj się z lekarzem.'),
          links: [{ to: '/patient/pregnancy', label: t('Program ciążowy') }, ask],
        }
      case 'messages':
        return { text: f.unread_messages ? messagesText(f.unread_messages) : t('Napisz do lekarza - odpowie w wiadomościach.'), links: [ask] }
      default: break
    }
  }

  if (role === 'doctor') {
    switch (intent) {
      case 'alerts': {
        const list = [...(data.alerts ?? [])].sort((a, b) => (a.level === 'high' ? 0 : 1) - (b.level === 'high' ? 0 : 1))
        if (!list.length) return { text: t('Brak alertów - wszyscy pacjenci są pod kontrolą.'), links }
        const byPatient = {}
        for (const a of list) (byPatient[a.patient_name] ??= []).push(a)
        return {
          text: `${t('Uwagi wymagają:')}\n` + Object.entries(byPatient).slice(0, 6).map(([name, alerts]) =>
            `• ${name}: ${alerts.map((a) => `${a.level === 'high' ? '❗ ' : ''}${ts(a.message)}${a.read ? '' : ` (${t('nowy')})`}`).join('; ')}`).join('\n'),
          links: [{ to: '/doctor', label: t('Pulpit') }],
        }
      }
      case 'visits':
        return {
          text: t('Wizyty do uzupełnienia: {count}. Wizyty dzisiaj: {today}.', { count: f.visits_to_complete, today: f.visits_today }),
          links: [{ to: '/doctor', label: t('Pulpit') }],
        }
      case 'messages':
        return { text: f.unread_messages ? messagesText(f.unread_messages) : t('Nie masz nieprzeczytanych wiadomości.'), links: [{ to: '/doctor/messages', label: t('Wiadomości') }] }
      case 'patients':
        return { text: t('Pacjenci pod opieką: {patients}, aktywne leczenia: {active}.', { patients: f.patients, active: f.active_treatments }), links: [{ to: '/doctor/patients', label: t('Pacjenci') }] }
      default: break
    }
  }

  if (role === 'admin') {
    switch (intent) {
      case 'pending':
        return { text: t('Lekarze czekający na zatwierdzenie konta: {count}.', { count: f.pending_doctors }), links: [{ to: '/admin', label: t('Użytkownicy') }] }
      case 'users': case 'patients':
        return { text: t('Pacjenci: {patients}, lekarze: {doctors}, aktywne leczenia: {active}.', { patients: f.patients, doctors: f.doctors, active: f.active_treatments }), links: [{ to: '/admin', label: t('Użytkownicy') }] }
      case 'stats':
        return { text: t('Zbiorcze statystyki (bez danych konkretnych pacjentów) są w zakładce Statystyki.'), links: [{ to: '/admin/stats', label: t('Statystyki') }] }
      default: break
    }
  }

  return {
    text: t('Tego nie wiem - odpowiadam tylko na podstawie danych zapisanych w RetinoCare. Wybierz jedno z pytań poniżej.')
      + (role === 'patient' ? ` ${t('Z innymi pytaniami zwróć się do lekarza.')}` : ''),
    links: role === 'patient' ? [ask] : [],
  }
}
