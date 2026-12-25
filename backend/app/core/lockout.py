from datetime import datetime, timedelta

MAX_ATTEMPTS = 5
WINDOW = timedelta(minutes=10)


def locked_until(failures: list[datetime], now: datetime) -> datetime | None:
    """Given the timestamps of recent failed logins, return when the lock ends, or None."""
    recent = sorted((t for t in failures if t > now - WINDOW), reverse=True)
    if len(recent) < MAX_ATTEMPTS:
        return None
    return recent[MAX_ATTEMPTS - 1] + WINDOW