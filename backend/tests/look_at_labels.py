import sys
from collections import Counter
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Detection, Event

LABELS = ["neptune", "ipsweep", "nmap", "guess_passwd"]

with SessionLocal() as db:
    rows = db.execute(
        select(Event)
        .join(Detection, Detection.event_id == Event.id)
        .where(Detection.is_malicious.is_(True), Event.id % 2 == 1)  # tuning half only
    ).scalars().all()

for label in LABELS:
    ev = [e for e in rows if e.sim_label == label]
    print(f"\n{label}: {len(ev)} events (tuning half)")
    if not ev:
        continue
    print("  flag:", Counter(e.flag for e in ev).most_common(4))
    print("  protocol:", Counter(e.protocol for e in ev).most_common(3))
    print("  service:", Counter(e.service for e in ev).most_common(4))
    print("  serror_rate:", Counter(round(e.serror_rate, 1) for e in ev).most_common(4))
    print("  failed logins:", Counter(e.num_failed_logins for e in ev).most_common(3))