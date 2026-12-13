"""Train the supervised Random Forest used alongside the Isolation Forest.
Run once from the backend folder:  python train_rf.py
Trains on KDDTrain+ and reports results on KDDTest+ (a separate file the model never sees)."""
import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

BASE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(BASE, 'models')
DATA = os.path.join(BASE, '..', 'data')

encoders = joblib.load(os.path.join(MODELS, 'encoders.pkl'))
feature_columns = joblib.load(os.path.join(MODELS, 'live_feature_columns.pkl'))

# NSL-KDD column positions: 1 protocol, 2 service, 3 flag, 4 src_bytes, 5 dst_bytes,
# 10 failed logins, 24 serror_rate, 41 label
USE = [1, 2, 3, 4, 5, 10, 24, 41]
NAMES = ['protocol_type', 'service', 'flag', 'src_bytes', 'dst_bytes',
         'num_failed_logins', 'serror_rate', 'label']


def load(name):
    return pd.read_csv(os.path.join(DATA, name), header=None, usecols=USE, names=NAMES)


def encode(df):
    out = df[feature_columns].copy()
    for col in ['protocol_type', 'service', 'flag']:
        mapping = {c: i for i, c in enumerate(encoders[col].classes_)}
        out[col] = df[col].map(mapping).fillna(0).astype(int)   # unseen value -> 0, same as detection_agent
    return out


train, test = load('KDDTrain+.txt'), load('KDDTest+.txt')
X_train, y_train = encode(train), (train['label'] != 'normal').astype(int)
X_test, y_test = encode(test), (test['label'] != 'normal').astype(int)

rf = RandomForestClassifier(n_estimators=100, min_samples_leaf=2, random_state=0, n_jobs=-1)
rf.fit(X_train, y_train)

pred = rf.predict(X_test)
print(f"Test file results: attacks caught {pred[y_test == 1].mean():.0%}, "
      f"false alarms {pred[y_test == 0].mean():.1%}")

path = os.path.join(MODELS, 'random_forest_live.pkl')
joblib.dump(rf, path, compress=3)
print(f"Saved {path} ({os.path.getsize(path) / 1e6:.1f} MB)")