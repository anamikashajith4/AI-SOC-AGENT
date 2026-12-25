from datetime import datetime, timedelta, timezone

from app.core.lockout import MAX_ATTEMPTS, WINDOW, locked_until

NOW = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)


def failures(n, minutes_ago=1):
    return [NOW - timedelta(minutes=minutes_ago, seconds=i) for i in range(n)]


def test_below_the_limit_is_not_locked():
    assert locked_until(failures(MAX_ATTEMPTS - 1), NOW) is None


def test_reaching_the_limit_locks():
    assert locked_until(failures(MAX_ATTEMPTS), NOW) is not None


def test_lock_ends_when_the_fifth_failure_ages_out():
    f = failures(MAX_ATTEMPTS)
    assert locked_until(f, NOW) == f[MAX_ATTEMPTS - 1] + WINDOW


def test_old_failures_are_ignored():
    assert locked_until(failures(MAX_ATTEMPTS, minutes_ago=11), NOW) is None


def test_lock_expires_after_the_window():
    later = NOW + WINDOW + timedelta(minutes=1)
    assert locked_until(failures(MAX_ATTEMPTS), later) is None