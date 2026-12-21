import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from app.services.policy_service import decide

cases = [
    ("critical", "syn_flood", "203.0.113.14"),
    ("high", "probe", "198.51.100.23"),
    ("critical", "probe", "192.168.1.47"),
    ("medium", "probe", "203.0.113.14"),
    ("low", "unclassified", "192.168.1.5"),
]
for sev, attack, ip in cases:
    d = decide(sev, attack, ip)
    print(f"{sev:9s} {ip:15s} -> {d['action_type']:13s} approval={d['requires_approval']}")