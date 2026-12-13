import sklearn
import pandas as pd
import log_simulator as ls
from detection_agent import detect

print("scikit-learn version:", sklearn.__version__)
rows = []
for _ in range(3000):
    log = ls.generate_log_entry()
    r = detect(log)
    rows.append((log['is_attack_injected'], r['anomaly_score'], r['ai_flagged']))

df = pd.DataFrame(rows, columns=['attack', 'score', 'flagged'])
a, n = df[df.attack], df[~df.attack]
print(f"\nRows tested: {len(df)}  (attacks: {len(a)}, normal: {len(n)})")
print(f"Your detection_agent.py flags {a.flagged.mean():.0%} of attacks and {n.flagged.mean():.1%} of normal logs\n")
for t in [0, -0.05, -0.10, -0.15]:
    print(f"score < {t:>5}: attacks caught {(a.score < t).mean():.0%}, false alarms {(n.score < t).mean():.1%}")
print("\nAttack scores  min / median / max:", round(a.score.min(), 3), round(a.score.median(), 3), round(a.score.max(), 3))
print("Normal scores  min / median / max:", round(n.score.min(), 3), round(n.score.median(), 3), round(n.score.max(), 3))