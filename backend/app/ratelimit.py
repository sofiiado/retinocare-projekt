import time
from collections import defaultdict, deque
from threading import Lock

WINDOW_SECONDS = 15 * 60
MAX_PER_EMAIL = 5
MAX_PER_IP = 20


class LoginLimiter:
    def __init__(self):
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def _recent(self, key: str, now: float) -> deque[float]:
        attempts = self._failures[key]
        while attempts and attempts[0] <= now - WINDOW_SECONDS:
            attempts.popleft()
        return attempts

    def retry_after(self, email: str, ip: str) -> int:
        now = time.monotonic()
        with self._lock:
            waits = []
            for key, limit in ((f"email:{email}", MAX_PER_EMAIL), (f"ip:{ip}", MAX_PER_IP)):
                attempts = self._recent(key, now)
                if len(attempts) >= limit:
                    waits.append(attempts[0] + WINDOW_SECONDS - now)
            return int(max(waits)) + 1 if waits else 0

    def failure(self, email: str, ip: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._failures[f"email:{email}"].append(now)
            self._failures[f"ip:{ip}"].append(now)

    def success(self, email: str) -> None:
        with self._lock:
            self._failures.pop(f"email:{email}", None)

    def reset(self) -> None:
        with self._lock:
            self._failures.clear()


login_limiter = LoginLimiter()
invite_limiter = LoginLimiter()
mfa_limiter = LoginLimiter()


class EmailThrottle:
    COOLDOWN = 60

    def __init__(self):
        self._last: dict[str, float] = {}
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            if now - self._last.get(key, -self.COOLDOWN) < self.COOLDOWN:
                return False
            self._last[key] = now
            return True

    def reset(self) -> None:
        with self._lock:
            self._last.clear()


email_throttle = EmailThrottle()
