from pathlib import Path
import shap
import joblib
import pandas as pd

MODEL_DIR = Path(__file__).resolve().parents[2] / "models"  # backend/models

_model = joblib.load(MODEL_DIR / "isolation_forest_live.pkl")
_encoders = joblib.load(MODEL_DIR / "encoders.pkl")
_columns = joblib.load(MODEL_DIR / "live_feature_columns.pkl")

MODEL_NAME = "isolation_forest"
MODEL_VERSION = "live-v1"
IF_CUTOFF = -0.05  # flag the event if its score is below this


def _encode(column: str, value: str) -> int:
    le = _encoders[column]
    return int(le.transform([value])[0]) if value in le.classes_ else 0


def _features(log: dict) -> pd.DataFrame:
    row = {
        "protocol_type": _encode("protocol_type", log["protocol_type"]),
        "service": _encode("service", log["service"]),
        "flag": _encode("flag", log["flag"]),
        "src_bytes": log["src_bytes"],
        "dst_bytes": log["dst_bytes"],
        "num_failed_logins": log["num_failed_logins"],
        "serror_rate": log["serror_rate"],
    }
    return pd.DataFrame([row])[_columns]


def severity_for(score: float) -> str:
    """Lower score = more suspicious. Thresholds can be tuned later."""
    if score >= IF_CUTOFF:
        return "low"
    if score >= -0.10:
        return "medium"
    if score >= -0.20:
        return "high"
    return "critical"


def score_log(log: dict) -> dict:
    """Score one log with the Isolation Forest only."""
    score = round(float(_model.decision_function(_features(log))[0]), 4)
    flagged = score < IF_CUTOFF
    return {
        "anomaly_score": score,
        "is_malicious": flagged,
        "severity": severity_for(score) if flagged else "low",
        "model_name": MODEL_NAME,
        "model_version": MODEL_VERSION,
    }
_explainer = None


def _get_explainer():
    global _explainer
    if _explainer is None:
        _explainer = shap.TreeExplainer(_model)  # built once, reused for every event
    return _explainer


def explain_log(log: dict) -> dict:
    """SHAP values for one log. Negative = pushed toward anomalous, positive = toward normal."""
    X = _features(log)
    values = _get_explainer().shap_values(X)[0]
    raw = {
        "protocol_type": log["protocol_type"],
        "service": log["service"],
        "flag": log["flag"],
        "src_bytes": log["src_bytes"],
        "dst_bytes": log["dst_bytes"],
        "num_failed_logins": log["num_failed_logins"],
        "serror_rate": log["serror_rate"],
    }
    items = [
        {"feature": col, "shap": round(float(v), 4), "value": raw[col]}
        for col, v in zip(X.columns, values)
    ]
    items.sort(key=lambda i: -abs(i["shap"]))
    return {"features": items}