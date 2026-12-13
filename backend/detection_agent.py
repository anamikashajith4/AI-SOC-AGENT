import joblib
import pandas as pd
import os

MODEL_DIR = os.path.join(os.path.dirname(__file__), 'models')

# Model 1: Isolation Forest (unsupervised, trained on normal traffic only)
model = joblib.load(os.path.join(MODEL_DIR, 'isolation_forest_live.pkl'))
# Model 2: Random Forest (supervised, trained on labelled NSL-KDD attacks) -- create it with: python train_rf.py
rf_model = joblib.load(os.path.join(MODEL_DIR, 'random_forest_live.pkl'))
encoders = joblib.load(os.path.join(MODEL_DIR, 'encoders.pkl'))
live_feature_columns = joblib.load(os.path.join(MODEL_DIR, 'live_feature_columns.pkl'))

IF_CUTOFF = -0.05   # Isolation Forest: flag if its score is below this


def safe_encode(column_name, value):
    """Encode a text value using the saved encoder. Falls back to 0 if it's an unseen category."""
    le = encoders[column_name]
    if value in le.classes_:
        return int(le.transform([value])[0])
    return 0


def build_feature_vector(log):
    """Turn a log entry into the 7-feature row the live models expect."""
    row = {
        'protocol_type': safe_encode('protocol_type', log['protocol_type']),
        'service': safe_encode('service', log['service']),
        'flag': safe_encode('flag', log['flag']),
        'src_bytes': log['src_bytes'],
        'dst_bytes': log['dst_bytes'],
        'num_failed_logins': log['num_failed_logins'],
        'serror_rate': log['serror_rate'],
    }
    return pd.DataFrame([row])[live_feature_columns]


def detect(log):
    """Hybrid detection: flag a log if EITHER model flags it."""
    features = build_feature_vector(log)
    if_score = float(model.decision_function(features)[0])
    rf_prob = float(rf_model.predict_proba(features)[0][1])   # probability the log is an attack

    rf_flag = rf_prob >= 0.5
    if_flag = if_score < IF_CUTOFF

    # One score for the dashboard (lower = more suspicious). If only the Random Forest
    # flagged the log, use its confidence so severity still reflects how sure it is.
    score = min(if_score, -0.13 * rf_prob) if rf_flag else if_score

    return {
        "ai_flagged": bool(rf_flag or if_flag),
        "anomaly_score": round(score, 4),
    }