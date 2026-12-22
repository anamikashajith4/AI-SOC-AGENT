from app.services.forensics_rules import analyze, event_signals


def ev(i, **kw):
    base = dict(event_id=i, protocol="tcp", service="http", flag="SF", src_bytes=200,
                dst_bytes=300, num_failed_logins=0, serror_rate=0.0, anomaly_score=-0.1)
    return {**base, **kw}


def test_high_error_rate_is_syn_flood():
    assert event_signals(ev(1, flag="S0", serror_rate=1.0)) == ["syn_flood"]


def test_half_open_handshake_is_probe_even_with_high_error_rate():
    assert event_signals(ev(1, flag="SH", serror_rate=1.0)) == ["probe"]


def test_icmp_echo_request_is_probe():
    assert event_signals(ev(1, protocol="icmp", service="eco_i")) == ["probe"]


def test_other_icmp_is_flood():
    assert event_signals(ev(1, protocol="icmp", service="ecr_i")) == ["icmp_flood"]


def test_failed_login_is_password_guessing():
    assert "password_guessing" in event_signals(ev(1, num_failed_logins=1))


def test_large_transfer_is_bulk_transfer():
    assert "bulk_transfer" in event_signals(ev(1, src_bytes=283618))


def test_ordinary_event_has_no_signal():
    assert event_signals(ev(1)) == []


def test_password_guessing_wins_a_tie_with_probe():
    e = ev(1, service="telnet", flag="RSTO", num_failed_logins=1)
    assert event_signals(e) == ["probe", "password_guessing"]
    assert analyze([e])["key"] == "password_guessing"


def test_unmatched_incident_is_unclassified():
    a = analyze([ev(1), ev(2)])
    assert a["key"] == "unclassified"
    assert a["support"] == 0.0
    assert a["mitre"] == []


def test_flood_incident_report():
    events = [ev(i, flag="S0", serror_rate=1.0) for i in range(1, 5)]
    a = analyze(events)
    assert a["key"] == "syn_flood"
    assert a["support"] == 1.0
    assert a["mitre"][0]["id"] == "T1498"
    assert all("event_id" in item for item in a["evidence"])


def test_many_services_suggest_scanning():
    events = [ev(i, service=f"svc{i}") for i in range(1, 6)]
    assert analyze(events)["key"] == "probe"


def test_evidence_is_capped_at_five_and_worst_score_first():
    events = [ev(i, flag="S0", serror_rate=1.0, anomaly_score=-0.01 * i) for i in range(1, 9)]
    evidence = analyze(events)["evidence"]
    assert len(evidence) == 5
    assert evidence[0]["event_id"] == 8  # the most negative score


def test_agent_never_needs_the_hidden_label():
    # events carry no sim_label field at all, and analysis still works
    assert "sim_label" not in ev(1)
    analyze([ev(1, flag="S0", serror_rate=1.0)])