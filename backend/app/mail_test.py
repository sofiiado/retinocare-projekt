import sys

from app.config import settings
from app.mailer import build_message, deliver, link


def main():
    if len(sys.argv) != 2:
        print("Użycie: python -m app.mail_test <adres e-mail>")
        sys.exit(1)
    if not settings.smtp_host:
        print("SMTP_HOST nie jest ustawiony - uzupełnij ustawienia poczty w .env")
        sys.exit(1)
    print(f"Wysyłam przez {settings.smtp_host}:{settings.smtp_port} ({settings.smtp_security}) "
          f"jako {settings.smtp_user or '(bez logowania)'}…")
    msg = build_message(sys.argv[1], "Test poczty - RetinoCare",
                        ["To jest wiadomość testowa z RetinoCare.", "Jeśli ją widzisz, wysyłka e-maili działa."],
                        ("Otwórz aplikację", link("/")))
    try:
        deliver(msg)
    except Exception as exc:
        print(f"BŁĄD: {type(exc).__name__}: {exc}")
        sys.exit(1)
    print("Wysłano. Sprawdź skrzynkę (także folder spam).")


if __name__ == "__main__":
    main()
