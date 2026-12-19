from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from app.config import settings

PRODID = "-//RetinoCare//Wizyty kontrolne//PL"
MAX_LINE_OCTETS = 75


def escape(text: str) -> str:
    return (text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
            .replace("\r\n", "\\n").replace("\n", "\\n"))


def fold(line: str) -> str:
    parts, current, size = [], "", 0
    for ch in line:
        width = len(ch.encode())
        if size + width > MAX_LINE_OCTETS:
            parts.append(current)
            current, size = " ", 1
        current += ch
        size += width
    parts.append(current)
    return "\r\n".join(parts)


def utc_stamp(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def event(uid: str, start_local: datetime, minutes: int, summary: str, description: str,
          alarm_minutes: int | None = None) -> str:
    start = start_local.replace(tzinfo=ZoneInfo(settings.timezone))
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        f"PRODID:{PRODID}",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{utc_stamp(datetime.now(timezone.utc))}",
        f"DTSTART:{utc_stamp(start)}",
        f"DTEND:{utc_stamp(start + timedelta(minutes=minutes))}",
        f"SUMMARY:{escape(summary)}",
        f"DESCRIPTION:{escape(description)}",
        "STATUS:CONFIRMED",
        "TRANSP:OPAQUE",
    ]
    if alarm_minutes:
        lines += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{escape(summary)}",
                  f"TRIGGER:-PT{alarm_minutes}M", "END:VALARM"]
    lines += ["END:VEVENT", "END:VCALENDAR"]
    return "\r\n".join(fold(line) for line in lines) + "\r\n"
