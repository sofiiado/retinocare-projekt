import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import make_msgid
from html import escape

from app.config import settings

log = logging.getLogger("uvicorn.error")

PRIMARY = "#c4541b"


def link(path: str) -> str:
    return settings.app_url.rstrip("/") + path


def sender() -> str:
    if settings.mail_from:
        return settings.mail_from
    return f"RetinoCare <{settings.smtp_user or 'no-reply@retinocare.local'}>"


def build_message(to: str, subject: str, paragraphs: list[str],
                  button: tuple[str, str] | None = None, note: str | None = None) -> EmailMessage:
    text = "\n\n".join(paragraphs)
    if button:
        text += f"\n\n{button[0]}: {button[1]}"
    if note:
        text += f"\n\n{note}"
    text += "\n\n--\nRetinoCare - wiadomość wysłana automatycznie, nie odpowiadaj na nią."

    body = "".join(f'<p style="margin:0 0 14px">{escape(p)}</p>' for p in paragraphs)
    if button:
        label, url = escape(button[0]), escape(button[1], quote=True)
        body += (f'<p style="margin:22px 0"><a href="{url}" style="background:{PRIMARY};color:#fff;'
                 f'padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:600;'
                 f'display:inline-block">{label}</a></p>'
                 f'<p style="margin:0 0 14px;font-size:12px;color:#6b7c7b">Jeśli przycisk nie działa, '
                 f'skopiuj ten adres do przeglądarki:<br><a href="{url}" style="color:{PRIMARY};'
                 f'word-break:break-all">{url}</a></p>')
    if note:
        body += f'<p style="margin:0 0 14px;font-size:13px;color:#6b7c7b">{escape(note)}</p>'
    html = f"""<!doctype html>
<html lang="pl"><body style="margin:0;background:#f3f6f6;font-family:Segoe UI,Arial,sans-serif;color:#1d2b2a">
<div style="max-width:560px;margin:0 auto;padding:28px 16px">
  <div style="font-size:20px;font-weight:700;color:{PRIMARY};margin-bottom:16px">RetinoCare</div>
  <div style="background:#fff;border-radius:12px;padding:26px;font-size:15px;line-height:1.55">{body}</div>
  <p style="font-size:12px;color:#8a9a99;margin-top:16px">Wiadomość wysłana automatycznie przez RetinoCare
  - nie odpowiadaj na nią.</p>
</div></body></html>"""

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender()
    msg["To"] = to
    msg["Message-ID"] = make_msgid(domain="retinocare")
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")
    return msg


def deliver(msg: EmailMessage) -> None:
    if not settings.smtp_host:
        log.warning("SMTP_HOST nie jest ustawiony - e-mail do %s nie został wysłany:\n%s",
                    msg["To"], msg.get_body(("plain",)).get_content())
        return
    context = ssl.create_default_context()
    if settings.smtp_security == "ssl":
        server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20, context=context)
    else:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
    with server:
        if settings.smtp_security == "starttls":
            server.starttls(context=context)
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)


def send_email(to: str, subject: str, paragraphs: list[str],
               button: tuple[str, str] | None = None, note: str | None = None) -> None:
    try:
        deliver(build_message(to, subject, paragraphs, button, note))
    except Exception:
        log.exception("Nie udało się wysłać e-maila do %s", to)
