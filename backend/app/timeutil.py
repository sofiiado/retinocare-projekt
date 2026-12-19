from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.config import settings


def today() -> date:
    return datetime.now(ZoneInfo(settings.timezone)).date()


def now_local() -> datetime:
    return datetime.now(ZoneInfo(settings.timezone)).replace(tzinfo=None, microsecond=0)
