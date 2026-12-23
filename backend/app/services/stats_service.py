from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Detection, Event, Incident, ResponseAction
from app.services import sandbox_service
from app.services.incident_service import RANK

WINDOW_MIN = 15
BUCKET_SEC = 30
GRAPH_MIN = 5


def get_stats(db: Session) -> dict:
    total = db.scalar(select(func.count(Event.id))) or 0
    flagged = db.scalar(
        select(func.count(Detection.id)).where(Detection.is_malicious.is_(True))
    ) or 0
    critical = db.scalar(
        select(func.count(Detection.id)).where(
            Detection.is_malicious.is_(True), Detection.severity == "critical"
        )
    ) or 0
    open_incidents = db.scalar(
        select(func.count(Incident.id)).where(Incident.status != "resolved")
    ) or 0

    # Grading only: compare the hidden simulation label with the detector's decision
    attacks_total = db.scalar(
        select(func.count(Event.id)).where(Event.sim_label != "normal")
    ) or 0
    attacks_caught = db.scalar(
        select(func.count(Event.id))
        .join(Detection, Detection.event_id == Event.id)
        .where(Event.sim_label != "normal", Detection.is_malicious.is_(True))
    ) or 0

    return {
        "logs_processed": total,
        "events_flagged": flagged,
        "critical_alerts": critical,
        "open_incidents": open_incidents,
        "simulated_attacks_total": attacks_total,
        "simulated_attacks_caught": attacks_caught,
    }


def _worse(a: str, b: str) -> str:
    return a if RANK[a] >= RANK[b] else b


def get_overview(db: Session) -> dict:
    now = datetime.now(timezone.utc)
    since = now - timedelta(minutes=WINDOW_MIN)
    graph_since = now - timedelta(minutes=GRAPH_MIN)

    rows = db.execute(
        select(Event.timestamp, Event.src_ip, Detection.is_malicious, Detection.severity)
        .join(Detection, Detection.event_id == Event.id)
        .where(Event.timestamp >= since)
    ).all()

    n_buckets = WINDOW_MIN * 60 // BUCKET_SEC
    timeline = [{"flagged": 0, "total": 0} for _ in range(n_buckets)]
    flagged_by_ip = Counter()
    worst_by_ip = {}
    graph = defaultdict(lambda: {"total": 0, "flagged": 0, "worst": "low"})
    flagged_total = 0

    for ts, ip, bad, sev in rows:
        idx = min(n_buckets - 1, max(0, int((ts - since).total_seconds() // BUCKET_SEC)))
        timeline[idx]["total"] += 1
        if bad:
            timeline[idx]["flagged"] += 1
            flagged_total += 1
            flagged_by_ip[ip] += 1
            worst_by_ip[ip] = _worse(worst_by_ip.get(ip, "low"), sev)
        if ts >= graph_since:
            g = graph[ip]
            g["total"] += 1
            if bad:
                g["flagged"] += 1
                g["worst"] = _worse(g["worst"], sev)

    severity = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    for sev, n in db.execute(
        select(Incident.severity, func.count(Incident.id))
        .where(Incident.status != "resolved")
        .group_by(Incident.severity)
    ).all():
        severity[sev] = n

    recent = db.scalars(select(Incident).order_by(Incident.last_seen.desc()).limit(5)).all()
    top_graph = sorted(graph.items(), key=lambda kv: (-kv[1]["flagged"], -kv[1]["total"]))[:12]

    return {
        "window_minutes": WINDOW_MIN,
        "events_window": len(rows),
        "flagged_window": flagged_total,
        "flag_rate": round(flagged_total / len(rows), 3) if rows else 0,
        "events_total": db.scalar(select(func.count(Event.id))) or 0,
        "open_incidents": sum(severity.values()),
        "pending_approvals": db.scalar(
            select(func.count(ResponseAction.id)).where(ResponseAction.status == "proposed")
        ) or 0,
        "active_blocks": len(sandbox_service.active_blocks(db)),
        "timeline": timeline,
        "severity": severity,
        "top_sources": [
            {"ip": ip, "flagged": n, "worst": worst_by_ip[ip]}
            for ip, n in flagged_by_ip.most_common(5)
        ],
        "graph": [{"ip": ip, **v} for ip, v in top_graph],
        "recent_incidents": [
            {"id": i.id, "title": i.title, "src_ip": i.src_ip, "severity": i.severity,
             "status": i.status, "alert_count": i.alert_count, "last_seen": i.last_seen}
            for i in recent
        ],
    }