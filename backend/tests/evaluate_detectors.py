import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.neighbors import LocalOutlierFactor

BACKEND = Path(__file__).resolve().parents[1]
DATA = BACKEND.parent / "data"
MODELS = BACKEND / "models"
OUT = BACKEND / "results"
OUT.mkdir(exist_ok=True)
LIVE_CUTOFF = -0.05  # the cutoff the live dashboard uses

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


def load(name):
    return pd.read_csv(DATA / name, names=COLUMNS)


def encode(df):
    X = df.copy()
    for col in ["protocol_type", "service", "flag"]:
        mapping = {c: i for i, c in enumerate(encoders[col].classes_)}
        X[col] = df[col].map(mapping).fillna(0).astype(int)  # unseen value -> 0, as in the live system
    return X[feature_cols]


def metrics(y, p):
    tp = int(((y == 1) & (p == 1)).sum())
    tn = int(((y == 0) & (p == 0)).sum())
    fp = int(((y == 0) & (p == 1)).sum())
    fn = int(((y == 1) & (p == 0)).sum())
    prec = tp / (tp + fp) if tp + fp else 0.0
    rec = tp / (tp + fn) if tp + fn else 0.0
    return {
        "acc": (tp + tn) / len(y),
        "prec": prec,
        "rec": rec,
        "f1": 2 * prec * rec / (prec + rec) if prec + rec else 0.0,
        "fpr": fp / (fp + tn) if fp + tn else 0.0,
    }


def rule(X):
    flag = (X["num_failed_logins"] > 3) | (X["serror_rate"] > 0.5) | (X["num_compromised"] > 0)
    return flag.astype(int).to_numpy()


# Setup A: the notebook's split (KDDTrain+: held-out normal rows + all attack rows)
print("Loading data...")
train = load("KDDTrain+.txt")
is_attack = (train["label"] != "normal").to_numpy()
X_train_all = encode(train)
X_normal, X_attack = X_train_all[~is_attack], X_train_all[is_attack]
X_train, X_test_normal = train_test_split(X_normal, test_size=0.2, random_state=42)  # same as notebook
X_A = pd.concat([X_test_normal, X_attack])
y_A = np.array([0] * len(X_test_normal) + [1] * len(X_attack))

# Setup B: the separate KDDTest+ file, which the models never saw
test = load("KDDTest+.txt")
X_B = encode(test)
y_B = (test["label"] != "normal").astype(int).to_numpy()

print("Fitting Local Outlier Factor (this is the slow part)...")
t0 = time.time()
lof_full = LocalOutlierFactor(n_neighbors=20, contamination=0.1, novelty=True, n_jobs=-1).fit(X_train)
lof_live = LocalOutlierFactor(n_neighbors=20, contamination=0.1, novelty=True, n_jobs=-1).fit(X_train[live_cols])
print(f"  fitted in {time.time() - t0:.0f}s")

detectors = [
    ("Rule-based baseline (3 fields)", rule),
    ("Isolation Forest, 40 features", lambda X: (if_full.predict(X) == -1).astype(int)),
    ("Local Outlier Factor, 40 features", lambda X: (lof_full.predict(X) == -1).astype(int)),
    ("Isolation Forest, 7 features", lambda X: (if_live.predict(X[live_cols]) == -1).astype(int)),
    ("Isolation Forest, 7 features, live cutoff -0.05",
     lambda X: (if_live.decision_function(X[live_cols]) < LIVE_CUTOFF).astype(int)),
    ("Local Outlier Factor, 7 features", lambda X: (lof_live.predict(X[live_cols]) == -1).astype(int)),
]


def run(title, X, y):
    n_att = int(y.sum())
    lines = [
        f"### {title}",
        f"{len(y)} rows: {n_att} attacks ({n_att / len(y):.0%}) and {len(y) - n_att} normal.",
        "",
        "| Detector | Accuracy | Precision | Recall | F1 | False-positive rate |",
        "|---|---|---|---|---|---|",
    ]
    for name, fn in detectors:
        print(f"  scoring: {name}")
        m = fn(X)
        r = metrics(y, m)
        lines.append(
            f"| {name} | {r['acc']:.1%} | {r['prec']:.1%} | {r['rec']:.1%} | {r['f1']:.1%} | {r['fpr']:.1%} |"
        )
    return "\n".join(lines)


report = "\n\n".join([
    run("Setup A: held-out normal rows plus all attack rows of KDDTrain+ (the notebook's split)", X_A, y_A),
    run("Setup B: the separate KDDTest+ file", X_B, y_B),
])
print("\n" + report)
(OUT / "evaluation.md").write_text(report + "\n", encoding="utf-8")
print(f"\nSaved to {OUT / 'evaluation.md'}")