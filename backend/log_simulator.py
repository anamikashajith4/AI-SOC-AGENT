import os
import random
import pandas as pd
from datetime import datetime

# Every value comes from the real NSL-KDD file. Nothing is invented.
DATA_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'KDDTest+.txt')

# Column positions in the NSL-KDD file that our model uses (plus the label at position 41)
_df = pd.read_csv(DATA_PATH, header=None, usecols=[1, 2, 3, 4, 5, 10, 24, 41],
                  names=['protocol_type', 'service', 'flag', 'src_bytes', 'dst_bytes',
                         'num_failed_logins', 'serror_rate', 'label'])
_df['record_id'] = _df.index + 1                       # row number in the dataset file
_df = _df.sample(frac=1, random_state=42).reset_index(drop=True)   # shuffled once
_normal = _df[_df['label'] == 'normal']
_attack = _df[_df['label'] != 'normal']

# None  = replay the dataset exactly as it is (about 57% of this file is attacks)
# 0.10  = still real rows, but pick an attack row only 10% of the time (calmer dashboard)
ATTACK_RATE = None
_pos = 0


def generate_log_entry():
    """Return the next real record from the dataset."""
    global _pos
    if ATTACK_RATE is None:
        row = _df.iloc[_pos % len(_df)]
        _pos += 1
    else:
        pool = _attack if random.random() < ATTACK_RATE else _normal
        row = pool.sample(1).iloc[0]
    is_attack = row['label'] != 'normal'
    return {
        "timestamp": datetime.now().isoformat(),
        "record_id": int(row['record_id']),
        "protocol_type": row['protocol_type'],
        "service": row['service'],
        "flag": row['flag'],
        "src_bytes": int(row['src_bytes']),
        "dst_bytes": int(row['dst_bytes']),
        "num_failed_logins": int(row['num_failed_logins']),
        "serror_rate": float(row['serror_rate']),
        "is_attack_injected": is_attack,
        "attack_type": row['label'] if is_attack else None,
    }


if __name__ == "__main__":
    for _ in range(5):
        log = generate_log_entry()
        print(f"record {log['record_id']} | {log['attack_type'] or 'normal'} | service={log['service']} | flag={log['flag']}")