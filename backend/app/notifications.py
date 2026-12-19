from fastapi import BackgroundTasks

from app.mailer import link, send_email
from app.models import Role, Substitution, User
from app.security import create_email_token

SET_PASSWORD_LINK_HOURS = 72

ROLE_NAME = {Role.patient: "pacjenta", Role.doctor: "lekarza", Role.admin: "administratora"}


def display_name(user: User) -> str:
    prefix = "dr " if user.role == Role.doctor else ""
    return f"{prefix}{user.first_name} {user.last_name}"


def password_changed(background: BackgroundTasks, user: User, by_admin: bool = False) -> None:
    what = ("Administrator ustawił nowe hasło do Twojego konta w RetinoCare." if by_admin
            else "Hasło do Twojego konta w RetinoCare zostało właśnie zmienione.")
    background.add_task(
        send_email, user.email, "Hasło zostało zmienione - RetinoCare",
        [f"Dzień dobry {user.first_name},", f"{what} Wszystkie wcześniejsze sesje zostały wylogowane."],
        ("Zaloguj się", link("/login")),
        "Jeśli ta zmiana nie pochodzi od Ciebie, od razu użyj opcji „Nie pamiętasz hasła?” na stronie "
        "logowania i skontaktuj się z administratorem.",
    )


def account_created(background: BackgroundTasks, user: User, doctor: User | None = None) -> None:
    token = create_email_token(user.id, "reset", SET_PASSWORD_LINK_HOURS * 60, user.token_version)
    paragraphs = [f"Dzień dobry {user.first_name},",
                  f"administrator założył dla Ciebie konto {ROLE_NAME[user.role]} w RetinoCare (login: {user.email})."]
    if doctor:
        paragraphs.append(f"Twoim lekarzem prowadzącym jest {display_name(doctor)}.")
    paragraphs.append("Ustaw własne hasło przyciskiem poniżej albo zaloguj się hasłem tymczasowym od administratora "
                      "- wtedy aplikacja poprosi o jego zmianę.")
    background.add_task(
        send_email, user.email, "Twoje konto w RetinoCare",
        paragraphs,
        ("Ustaw własne hasło", link(f"/reset-password?token={token}")),
        f"Link jest ważny {SET_PASSWORD_LINK_HOURS} godziny i działa tylko raz.",
    )


def treatment_created(background: BackgroundTasks, patient: User, doctor: User) -> None:
    background.add_task(
        send_email, patient.email, "Nowy plan leczenia - RetinoCare",
        [f"Dzień dobry {patient.first_name},",
         f"{display_name(doctor)} przygotował(a) dla Ciebie plan leczenia w RetinoCare.",
         "Zaloguj się, aby zobaczyć szczegóły, prowadzić dziennik objawów i listę zadań."],
        ("Przejdź do aplikacji", link("/login")),
    )


def new_message(background: BackgroundTasks, recipient: User, sender: User) -> None:
    path = "/doctor/messages" if recipient.role == Role.doctor else "/patient/messages"
    background.add_task(
        send_email, recipient.email, f"Nowa wiadomość od {display_name(sender)} - RetinoCare",
        [f"Dzień dobry {recipient.first_name},",
         f"masz nową wiadomość od {display_name(sender)} w RetinoCare. "
         "Ze względu na poufność treść jest widoczna tylko po zalogowaniu."],
        ("Przeczytaj wiadomość", link(path)),
        "Kolejne wiadomości w tej rozmowie nie wywołają nowego e-maila, dopóki tej nie przeczytasz.",
    )


def invite(background: BackgroundTasks, email: str, doctor: User, code: str, days: int) -> None:
    background.add_task(
        send_email, email, f"Zaproszenie od {display_name(doctor)} - RetinoCare",
        ["Dzień dobry,",
         f"{display_name(doctor)} zaprasza Cię do prowadzenia leczenia w aplikacji RetinoCare.",
         f"Twój kod zaproszenia: {code}",
         "Załóż konto przyciskiem poniżej (kod uzupełni się sam). Jeśli masz już konto, zaloguj się "
         "i wpisz kod w zakładce „Moje konto”."],
        ("Załóż konto", link(f"/register?code={code}")),
        f"Kod jest jednorazowy i ważny {days} dni.",
    )


def patient_joined(background: BackgroundTasks, doctor: User, patient: User) -> None:
    background.add_task(
        send_email, doctor.email, f"Nowy pacjent: {patient.first_name} {patient.last_name} - RetinoCare",
        [f"Dzień dobry {doctor.first_name},",
         f"{patient.first_name} {patient.last_name} dołączył(a) do Twoich pacjentów w RetinoCare. "
         "Możesz teraz założyć plan leczenia."],
        ("Przejdź do pacjentów", link("/doctor/patients")),
    )


def doctor_assigned(background: BackgroundTasks, patient: User, doctor: User) -> None:
    background.add_task(
        send_email, patient.email, "Przypisano lekarza - RetinoCare",
        [f"Dzień dobry {patient.first_name},",
         f"administrator przypisał Cię do pacjentów: {display_name(doctor)}. Lekarz może teraz przygotować "
         "Twój plan leczenia i widzieć Twoje wpisy."],
        ("Przejdź do aplikacji", link("/login")),
    )


def doctor_registered(background: BackgroundTasks, admins: list[User], doctor: User) -> None:
    for admin in admins:
        background.add_task(
            send_email, admin.email, f"Nowy lekarz czeka na zatwierdzenie: {doctor.first_name} {doctor.last_name}",
            [f"Dzień dobry {admin.first_name},",
             f"{doctor.first_name} {doctor.last_name} ({doctor.email}) założył(a) konto lekarza i potwierdził(a) "
             f"adres e-mail. Numer prawa wykonywania zawodu: {doctor.license_number}.",
             "Sprawdź numer w rejestrze lekarzy i zatwierdź albo odrzuć konto w panelu administratora."],
            ("Przejdź do panelu", link("/admin")),
        )


def doctor_decision(background: BackgroundTasks, doctor: User, approved: bool) -> None:
    if approved:
        background.add_task(
            send_email, doctor.email, "Konto lekarza zatwierdzone - RetinoCare",
            [f"Dzień dobry {doctor.first_name},",
             "administrator zatwierdził Twoje konto lekarza w RetinoCare. Możesz się już zalogować "
             "i zapraszać pacjentów kodami zaproszeń."],
            ("Zaloguj się", link("/login")),
        )
    else:
        background.add_task(
            send_email, doctor.email, "Konto lekarza nie zostało zatwierdzone - RetinoCare",
            [f"Dzień dobry {doctor.first_name},",
             "administrator nie zatwierdził Twojego konta lekarza w RetinoCare. Jeśli to pomyłka, "
             "skontaktuj się z administratorem placówki."],
        )


TWO_FACTOR_EVENTS = {
    "enabled": "Włączono logowanie dwuetapowe do Twojego konta w RetinoCare. Od teraz przy logowaniu "
               "poprosimy też o kod z aplikacji na telefonie.",
    "disabled": "Wyłączono logowanie dwuetapowe do Twojego konta w RetinoCare.",
    "reset": "Administrator wyłączył logowanie dwuetapowe do Twojego konta w RetinoCare (np. po utracie telefonu). "
             "Po zalogowaniu włącz je ponownie w zakładce „Moje konto”.",
}


def two_factor_changed(background: BackgroundTasks, user: User, event: str) -> None:
    background.add_task(
        send_email, user.email, "Logowanie dwuetapowe - RetinoCare",
        [f"Dzień dobry {user.first_name},", TWO_FACTOR_EVENTS[event]],
        ("Przejdź do aplikacji", link("/account")),
        "Jeśli ta zmiana nie pochodzi od Ciebie, od razu zmień hasło i skontaktuj się z administratorem.",
    )


def backup_code_used(background: BackgroundTasks, user: User, left: int) -> None:
    hint = ("Nie masz już kodów zapasowych - wygeneruj nowe w zakładce „Moje konto”." if left == 0
            else f"Zostało kodów zapasowych: {left}.")
    background.add_task(
        send_email, user.email, "Logowanie kodem zapasowym - RetinoCare",
        [f"Dzień dobry {user.first_name},",
         "ktoś zalogował się na Twoje konto w RetinoCare, używając kodu zapasowego zamiast kodu z aplikacji.",
         hint],
        ("Przejdź do aplikacji", link("/account")),
        "Jeśli to nie Ty, od razu zmień hasło i skontaktuj się z administratorem.",
    )


def period(item: Substitution) -> str:
    return f"{item.start_date:%d.%m.%Y}-{item.end_date:%d.%m.%Y}"


def substitution_created(background: BackgroundTasks, item: Substitution, doctor: User, substitute: User,
                         patients: list[User]) -> None:
    background.add_task(
        send_email, substitute.email, f"Zastępstwo (lekarz nieobecny: {display_name(doctor)}) - RetinoCare",
        [f"Dzień dobry {display_name(substitute)},",
         f"w dniach {period(item)} prowadzisz w zastępstwie pacjentów lekarza nieobecnego - "
         f"{display_name(doctor)}. "
         f"W tym czasie zobaczysz w panelu ich aktywne leczenia (obecnie: {len(patients)}), alerty i wiadomości.",
         *([f"Uwagi: {item.note}"] if item.note else []),
         "Po ostatnim dniu zastępstwa dostęp wygaśnie automatycznie."],
        ("Przejdź do aplikacji", link("/doctor")),
    )
    for patient in patients:
        if not patient.is_active:
            continue
        background.add_task(
            send_email, patient.email, "Lekarz zastępczy - RetinoCare",
            [f"Dzień dobry {patient.first_name},",
             f"w dniach {period(item)} Twój lekarz prowadzący - {display_name(doctor)} - jest nieobecny(-a). "
             f"W tym czasie leczenie prowadzi {display_name(substitute)}. Wiadomości wysłane w aplikacji trafią "
             "także do lekarza zastępującego."],
            ("Przejdź do aplikacji", link("/patient")),
        )


def substitution_cancelled(background: BackgroundTasks, item: Substitution, doctor: User,
                           substitute: User) -> None:
    background.add_task(
        send_email, substitute.email, "Zastępstwo odwołane - RetinoCare",
        [f"Dzień dobry {display_name(substitute)},",
         f"zastępstwo w dniach {period(item)} (lekarz nieobecny: {display_name(doctor)}) zostało odwołane. "
         "Dostęp do pacjentów tego lekarza zakończył się."],
    )
