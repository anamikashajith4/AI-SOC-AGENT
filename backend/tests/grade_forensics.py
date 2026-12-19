import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Detection, Event
from app.services.forensics_rules import analyze

HALVES = {"odd": 1, "even": 0}
half = sys.argv[1] if len(sys.argv) > 1 else ""
if half not in HALVES:
    sys.exit("Usage: python tests\\grade_forensics.py odd|even")

EXPECTED = {
    "neptune": "syn_flood",
    "smurf": "icmp_flood", "pod": "icmp_flood",
    "satan": "probe", "ipsweep": "probe", "nmap": "probe",
    "portsweep": "probe", "mscan": "probe", "saint": "probe",
    "guess_passwd": "password_guessing",
}

with SessionLocal() as db:
    rows = db.execute(
        select(Event, Detection)
        .join(Detection, Detection.event_id == Event.id)
        .where(Detection.is_malicious.is_(True))
    ).all()

seen, graded = set(), []
for e, d in rows:
    rid = (e.features or {}).get("record_id")
    if rid is None or rid % 2 != HALVES[half] or rid in seen:
        continue
    seen.add(rid)
    graded.append((e, d))

by_label = defaultdict(Counter)
for e, d in graded:
    event = {
        "event_id": e.id, "protocol": e.protocol, "service": e.service, "flag": e.flag,
        "src_bytes": e.src_bytes, "dst_bytes": e.dst_bytes,
        "num_failed_logins": e.num_failed_logins, "serror_rate": e.serror_rate,
        "anomaly_score": d.anomaly_score,
    }
    by_label[e.sim_label or "?"][analyze([event])["key"]] += 1  # sim_label never given to the agent

print(f"Half: {half} | unique flagged records graded: {len(graded)}\n")
print(f"{'true label':16s}{'n':>6s}  agent's answers")
right = total = 0
for label, counter in sorted(by_label.items(), key=lambda kv: -sum(kv[1].values())):
    n = sum(counter.values())
    answers = ", ".join(f"{k} {v}" for k, v in counter.most_common())
    mark = ""
    if label in EXPECTED:
        hit = counter[EXPECTED[label]]
        right += hit
        total += n
        mark = f"   <- scored: {hit}/{n} = {hit / n:.0%}"
    print(f"{label:16s}{n:>6d}  {answers}{mark}")

if total:
    print(f"\nScored attack types: {right}/{total} = {right / total:.0%} correct")
print(f"Normal traffic flagged as malicious (false positives): {sum(by_label['normal'].values())}")