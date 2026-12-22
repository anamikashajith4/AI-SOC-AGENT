import itertools
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

warnings.filterwarnings("ignore")

BACKEND = Path(__file__).resolve().parents[1]
DATA = BACKEND.parent / "data"
MODELS = BACKEND / "models"
OUT = BACKEND / "results"
OUT.mkdir(exist_ok=True)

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
CAT = ["protocol_type", "service", "flag"]
TARGET_FPRS = [0.01, 0.02, 0.05]

encoders = joblib.load(MODELS / "encoders.pkl")
feature_cols = joblib.load(MODELS / "feature_columns.pkl")
if_report1 = joblib.load(MODELS / "isolation_forest.pkl")


def enc_label(df):
    X = df.copy()
    for col in CAT:
        mapping = {c: i for i, c in enumerate(encoders[col].classes_)}
        X[col] = df[col].map(mapping).fillna(0).astype(int)
    return X[feature_cols]


def enc_onehot(df):
    parts = [df[[c for c in feature_cols if c not in CAT]]]
    for col in CAT:
        parts.append(pd.DataFrame(
            {f"{col}={c}": (df[col] == c).astype(int) for c in encoders[col].classes_},
            index=df.index))
    return pd.concat(parts, axis=1)


ENCODERS = {"label": enc_label, "onehot": enc_onehot}

train = pd.read_csv(DATA / "KDDTrain+.txt", names=COLUMNS)
test = pd.read_csv(DATA / "KDDTest+.txt", names=COLUMNS)
y_test = (test["label"] != "normal").astype(int).to_numpy()

# Same normal split as the notebook (random_state=42); the held-out normal rows plus the
# KDDTrain+ attack rows form the validation set. KDDTest+ is not touched until the end.
is_attack = (train["label"] != "normal").to_numpy()
normal_idx = train.index[~is_attack]
train_idx, hold_idx = train_test_split(normal_idx, test_size=0.2, random_state=42)
attack_idx = train.index[is_attack]
val_idx = hold_idx.append(attack_idx)
y_val = np.array([0] * len(hold_idx) + [1] * len(attack_idx))

print("Trying 8 configurations on the validation set (KDDTest+ is not used here)...")
results = []
for enc_name, n_trees, max_samples in itertools.product(ENCODERS, [100, 300], [256, 2048]):
    enc = ENCODERS[enc_name]
    model = IsolationForest(n_estimators=n_trees, max_samples=max_samples, random_state=42, n_jobs=-1)
    model.fit(enc(train.loc[train_idx]))
    val_scores = model.decision_function(enc(train.loc[val_idx]))
    auc = roc_auc_score(y_val, -val_scores)
    results.append((auc, enc_name, n_trees, max_samples, model))
    print(f"  {enc_name:7s} trees={n_trees:3d} max_samples={max_samples:4d}  validation AUC {auc:.4f}")

results.sort(key=lambda r: -r[0])
auc, enc_name, n_trees, max_samples, best = results[0]
enc = ENCODERS[enc_name]
print(f"\nBest on validation: {enc_name}, {n_trees} trees, max_samples={max_samples} (AUC {auc:.4f})")

hold_scores = best.decision_function(enc(train.loc[hold_idx]))
test_scores = best.decision_function(enc(test))


def row(name, flagged):
    f = flagged.astype(bool)
    tp = int((f & (y_test == 1)).sum())
    fp = int((f & (y_test == 0)).sum())
    tn = int((~f & (y_test == 0)).sum())
    fn = int((~f & (y_test == 1)).sum())
    prec = tp / (tp + fp) if tp + fp else 0.0
    return (f"| {name} | {(tp + tn) / len(y_test):.1%} | {prec:.1%} | {tp / (tp + fn):.1%} | {fp / (fp + tn):.1%} |")


lines = [
    "### Isolation Forest on KDDTest+ (scored once)",
    f"Settings chosen on a KDDTrain+ validation set: {enc_name} encoding, {n_trees} trees, max_samples={max_samples}.",
    "",
    f"ROC AUC on KDDTest+: report-1 model {roc_auc_score(y_test, -if_report1.decision_function(enc_label(test))):.4f}, "
    f"tuned model {roc_auc_score(y_test, -test_scores):.4f}",
    "",
    "| Configuration | Accuracy | Precision | Recall | False-positive rate |",
    "|---|---|---|---|---|",
    row("Report 1 model, default cutoff", if_report1.predict(enc_label(test)) == -1),
]
for fpr in TARGET_FPRS:
    cutoff = np.quantile(hold_scores, fpr)  # flags this share of held-out NORMAL traffic
    lines.append(row(f"Tuned model, cutoff for {fpr:.0%} false alarms", test_scores < cutoff))

report = "\n".join(lines)
print("\n" + report)
(OUT / "tuning.md").write_text(report + "\n", encoding="utf-8")
print(f"\nSaved to {OUT / 'tuning.md'}")