import time
import warnings
from pathlib import Path

import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.neighbors import LocalOutlierFactor

warnings.filterwarnings("ignore")

BACKEND = Path(__file__).resolve().parents[1]
DATA = BACKEND.parent / "data"
MODELS = BACKEND / "models"

COLUMNS = [
    "duration", "protocol_type", "service", "flag", "src_bytes", "dst_bytes", "land",
    "wrong_fragment", "urgent", "hot", "num_failed_logins", "logged_in", "num_compromised",
    "root_shell", "su_attempted", "num_root", "num_file_creations", "num_shells",
    "num_access_files", "num_outbound_cmds", "is_host_login", "is_guest_login", "count",
    "srv_count", "serror_rate", "srv_serror_rate", "rerror_rate", "srv_rerror_rate",
    "same_srv_rate", "diff_srv_rate", "srv_diff_host_rate", "dst_host_count",
    "dst_host_srv_count", "dst_host_same_srv_rate", "dst_host_diff_srv_rate",
    "dst_host_same_src_port_rate", "dst_host_srv_diff_host_rate", "dst_host_serror_rate",
    "dst_host_srv_serror_rate", "dst_host_rerror_rate", "dst_host_srv_rerror_rate",
    "label", "difficulty",
]

encoders = joblib.load(MODELS / "encoders.pkl")
feature_cols = joblib.load(MODELS / "feature_columns.pkl")
live_cols = joblib.load(MODELS / "live_feature_columns.pkl")
if_full = joblib.load(MODELS / "isolation_forest.pkl")
if_live = joblib.load(MODELS / "isolation_forest_live.pkl")


def encode(df):
    X = df.copy()
    for col in ["protocol_type", "service", "flag"]:
        mapping = {c: i for i, c in enumerate(encoders[col].classes_)}
        X[col] = df[col].map(mapping).fillna(0).astype(int)
    return X[feature_cols]


train = pd.read_csv(DATA / "KDDTrain+.txt", names=COLUMNS)
X_normal = encode(train[train["label"] == "normal"])
X_train, _ = train_test_split(X_normal, test_size=0.2, random_state=42)
test = encode(pd.read_csv(DATA / "KDDTest+.txt", names=COLUMNS))

lof_full = LocalOutlierFactor(n_neighbors=20, contamination=0.1, novelty=True, n_jobs=-1).fit(X_train)
lof_live = LocalOutlierFactor(n_neighbors=20, contamination=0.1, novelty=True, n_jobs=-1).fit(X_train[live_cols])

detectors = [
    ("Isolation Forest, 7 features (live)", lambda X: if_live.decision_function(X[live_cols])),
    ("Isolation Forest, 40 features", lambda X: if_full.decision_function(X)),
    ("Local Outlier Factor, 7 features", lambda X: lof_live.decision_function(X[live_cols])),
    ("Local Outlier Factor, 40 features", lambda X: lof_full.decision_function(X)),
]

SINGLE = test.iloc[:300]
print(f"Test rows: {len(test)} | single-event timing uses {len(SINGLE)} events\n")
print("| Detector | One event at a time (ms/event) | All 22,544 rows at once (ms/event) |")
print("|---|---|---|")
for name, fn in detectors:
    fn(SINGLE.iloc[[0]])  # warm-up, not timed
    t = time.perf_counter()
    for i in range(len(SINGLE)):
        fn(SINGLE.iloc[[i]])
    single = (time.perf_counter() - t) / len(SINGLE) * 1000
    t = time.perf_counter()
    fn(test)
    batch = (time.perf_counter() - t) / len(test) * 1000
    print(f"| {name} | {single:.2f} | {batch:.3f} |")