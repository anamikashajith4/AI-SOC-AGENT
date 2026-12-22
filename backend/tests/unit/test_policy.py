from app.services import policy_service
from app.services.policy_service import decide, is_protected


def test_critical_external_source_is_blocked_with_approval():
    d = decide("critical", "syn_flood", "203.0.113.14")
    assert d["action_type"] == "block_ip"
    assert d["requires_approval"] is True


def test_high_external_source_is_blocked_with_approval():
    d = decide("high", "probe", "198.51.100.23")
    assert d["action_type"] == "block_ip"
    assert d["requires_approval"] is True


def test_internal_source_is_isolated_not_blocked():
    for ip in ("192.168.1.47", "10.0.0.5"):
        d = decide("critical", "probe", ip)
        assert d["action_type"] == "isolate_host"
        assert d["requires_approval"] is True


def test_medium_only_notifies():
    d = decide("medium", "probe", "203.0.113.14")
    assert d["action_type"] == "notify"
    assert d["requires_approval"] is False


def test_low_is_only_logged():
    d = decide("low", "unclassified", "192.168.1.5")
    assert d["action_type"] == "log_only"
    assert d["requires_approval"] is False


def test_unknown_severity_falls_back_to_low_rule():
    assert decide("weird", "probe", "203.0.113.14")["action_type"] == "log_only"


def test_protected_prefix_check():
    policy = policy_service.load_policy()
    assert is_protected("192.168.1.1", policy)
    assert not is_protected("203.0.113.14", policy)


def test_monitor_only_mode_never_blocks(monkeypatch):
    fake = {
        "mode": "monitor_only",
        "block_duration_minutes": 30,
        "protected_prefixes": ["192.168."],
        "severity_rules": {
            "critical": {"action": "block_ip", "requires_approval": True},
            "high": {"action": "block_ip", "requires_approval": True},
            "medium": {"action": "notify", "requires_approval": False},
            "low": {"action": "log_only", "requires_approval": False},
        },
    }
    monkeypatch.setattr(policy_service, "load_policy", lambda: fake)
    d = decide("critical", "probe", "203.0.113.5")
    assert d["action_type"] == "notify"
    assert d["requires_approval"] is False
    assert d["block_minutes"] == 30