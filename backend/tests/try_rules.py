import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from app.services.forensics_rules import analyze


def ev(i, **kw):
    base = dict(event_id=i, protocol="tcp", service="http", flag="SF", src_bytes=200,
                dst_bytes=300, num_failed_logins=0, serror_rate=0.0, anomaly_score=-0.1)
    return {**base, **kw}


cases = {
    "flood": [ev(i, flag="S0", serror_rate=1.0, anomaly_score=-0.23) for i in range(1, 5)],
    "login": [ev(i, service="telnet", num_failed_logins=3) for i in range(5, 8)],
    "plain": [ev(9), ev(10)],
}
for name, events in cases.items():
    r = analyze(events)
    print(f"{name:6s} -> {r['name']} | support {r['support']} | {r['mitre']}")