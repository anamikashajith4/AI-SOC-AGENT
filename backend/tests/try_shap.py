import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))  # backend/

import shap

from log_simulator import generate_log_entry
from app.services import detection_service as ds


def first(predicate):
    while True:
        log = generate_log_entry()
        if predicate(log):
            return log


explainer = shap.TreeExplainer(ds._model)

samples = [
    ("ATTACK", first(lambda l: l["attack_type"] is not None)),
    ("NORMAL", first(lambda l: l["attack_type"] is None)),
]
for name, log in samples:
    X = ds._features(log)
    values = explainer.shap_values(X)[0]
    print(f"\n{name}: label={log['attack_type'] or 'normal'}, score={ds.score_log(log)['anomaly_score']}")
    for col, v in sorted(zip(X.columns, values), key=lambda p: -abs(p[1])):
        print(f"   {col:20s} {v:+.4f}")