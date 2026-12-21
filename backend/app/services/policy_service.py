from pathlib import Path

import yaml

POLICY_PATH = Path(__file__).resolve().parents[2] / "policy.yaml"  # backend/policy.yaml


def load_policy() -> dict:
    with open(POLICY_PATH, encoding="utf-8") as f:
        return yaml.safe_load(f)


def is_protected(ip: str, policy: dict) -> bool:
    return any(ip.startswith(p) for p in policy.get("protected_prefixes", []))


def decide(severity: str, attack_type: str, src_ip: str) -> dict:
    """What should the Response agent propose for this incident?"""
    policy = load_policy()
    rule = policy["severity_rules"].get(severity, policy["severity_rules"]["low"])
    action = rule["action"]
    approval = rule["requires_approval"]
    reason = f"{severity} severity {attack_type.replace('_', ' ')} from {src_ip}."

    if action == "block_ip" and is_protected(src_ip, policy):
        action, approval = "isolate_host", True
        reason += " Internal address: isolating instead of blocking."

    if policy.get("mode") == "monitor_only" and action in ("block_ip", "isolate_host"):
        action, approval = "notify", False
        reason += " Monitor-only mode: notification only."

    return {
        "action_type": action,
        "requires_approval": approval,
        "reason": reason,
        "block_minutes": policy.get("block_duration_minutes", 60),
    }