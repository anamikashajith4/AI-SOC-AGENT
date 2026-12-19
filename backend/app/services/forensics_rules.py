from collections import Counter

KNOWLEDGE = {
    "syn_flood": {
        "name": "SYN flood / denial of service",
        "mitre": [{"id": "T1498", "name": "Network Denial of Service"}],
        "story": "Many connection attempts from this source were never completed. "
                 "A high connection error rate like this is typical of a flood that "
                 "exhausts the target's connection capacity.",
        "actions": ["Block or rate-limit the source IP",
                    "Check the targeted service for resource exhaustion",
                    "Enable SYN-flood protection on the target"],
    },
    "password_guessing": {
        "name": "Password guessing / brute force",
        "mitre": [{"id": "T1110", "name": "Brute Force"}],
        "story": "Repeated failed logins were seen from this source, which is typical "
                 "of automated password guessing.",
        "actions": ["Block the source IP",
                    "Check whether any login succeeded",
                    "Reset passwords for the targeted accounts"],
    },
    "probe": {
        "name": "Network probing / port scan",
        "mitre": [{"id": "T1046", "name": "Network Service Discovery"}],
        "story": "This source touched many different services and many connections were "
                 "refused or reset, which is typical of scanning for open ports.",
        "actions": ["Block or monitor the source IP",
                    "Review which services responded to it",
                    "Close services that do not need to be exposed"],
    },
    "bulk_transfer": {
        "name": "Unusually large data transfer",
        "mitre": [{"id": "T1048", "name": "Exfiltration Over Alternative Protocol"}],
        "story": "Connections from this source moved far more data than normal traffic "
                 "does, which can indicate data theft or abuse of a file service.",
        "actions": ["Review what data was transferred and to whom",
                    "Limit the source's bandwidth while investigating",
                    "Check the file service for unauthorised access"],
    },
    "icmp_flood": {
        "name": "ICMP flood / smurf-style attack",
        "mitre": [{"id": "T1498", "name": "Network Denial of Service"}],
        "story": "A burst of ICMP traffic from this source was flagged, which is typical "
                 "of ping floods and amplification attacks.",
        "actions": ["Rate-limit ICMP from the source",
                    "Block the source IP",
                    "Disable ICMP replies to broadcast addresses"],
    },
    "unclassified": {
        "name": "Unclassified anomaly",
        "mitre": [],
        "story": "The traffic is unusual compared with the learned normal behaviour, but "
                 "it does not match any attack pattern this system knows.",
        "actions": ["Review the events manually",
                    "Monitor the source IP for further activity"],
    },
}

PROBE_FLAGS = {"REJ", "RSTR", "RSTO"}
SCAN_FLAGS = {"SH", "RSTOS0"}  # half-open handshakes typical of scans
BULK_BYTES = 100_000
PRIORITY = ["password_guessing", "syn_flood", "icmp_flood", "bulk_transfer", "probe"]  # tie-break


def event_signals(e: dict) -> list[str]:
    """Which hypotheses does this single event support?"""
    signals = []
    if e["protocol"] == "icmp":
        if e["service"] == "eco_i":
            signals.append("probe")        # ping request: host discovery
        else:
            signals.append("icmp_flood")   # echo replies and other ICMP
    elif e["flag"] in SCAN_FLAGS:
        signals.append("probe")
    elif e["serror_rate"] >= 0.8:
        signals.append("syn_flood")
    elif e["flag"] in PROBE_FLAGS:
        signals.append("probe")
    if e["num_failed_logins"] >= 1:
        signals.append("password_guessing")
    if max(e["src_bytes"], e["dst_bytes"]) >= BULK_BYTES:
        signals.append("bulk_transfer")
    return signals


def analyze(events: list[dict]) -> dict:
    """Pick the best-supported hypothesis for one incident. Never reads sim_label."""
    n = len(events)
    counts = Counter()
    per_event = {}
    for e in events:
        sig = event_signals(e)
        per_event[e["event_id"]] = sig
        counts.update(sig)

    distinct_services = len({e["service"] for e in events})
    if distinct_services >= 5:  # a source touching many services looks like scanning
        counts["probe"] += n // 2

    if not counts:
        key, support = "unclassified", 0.0
    else:
         top = max(counts.values())
         key = next(k for k in PRIORITY if counts[k] == top)   
         support = round(min(top / n, 1.0), 2)

    # Evidence: the strongest supporting events, each citing its event id
    supporting = [e for e in events if key in per_event[e["event_id"]]] or events
    supporting = sorted(supporting, key=lambda e: e["anomaly_score"])[:5]
    evidence = [
        {
            "event_id": e["event_id"],
            "text": f"{e['protocol']}/{e['service']}, flag {e['flag']}, "
                    f"error rate {e['serror_rate']}, failed logins {e['num_failed_logins']}, "
                    f"bytes {e['src_bytes']}/{e['dst_bytes']}, score {e['anomaly_score']}",
        }
        for e in supporting
    ]

    return {
        "key": key,
        **KNOWLEDGE[key],
        "support": support,  # share of events agreeing, NOT a calibrated probability
        "signal_counts": dict(counts),
        "distinct_services": distinct_services,
        "event_count": n,
        "evidence": evidence,
    }