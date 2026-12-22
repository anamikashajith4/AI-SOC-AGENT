### Setup A: held-out normal rows plus all attack rows of KDDTrain+ (the notebook's split)
72099 rows: 58630 attacks (81%) and 13469 normal.

| Detector | Accuracy | Precision | Recall | F1 | False-positive rate |
|---|---|---|---|---|---|
| Rule-based baseline (3 fields) | 68.1% | 99.6% | 61.0% | 75.6% | 1.1% |
| Isolation Forest, 40 features | 92.1% | 97.5% | 92.6% | 95.0% | 10.4% |
| Local Outlier Factor, 40 features | 92.8% | 97.5% | 93.5% | 95.5% | 10.4% |
| Isolation Forest, 7 features | 95.2% | 97.8% | 96.3% | 97.1% | 9.5% |
| Isolation Forest, 7 features, live cutoff -0.05 | 90.1% | 98.6% | 89.0% | 93.6% | 5.3% |
| Local Outlier Factor, 7 features | 85.5% | 97.3% | 84.5% | 90.5% | 10.0% |

### Setup B: the separate KDDTest+ file
22544 rows: 12833 attacks (57%) and 9711 normal.

| Detector | Accuracy | Precision | Recall | F1 | False-positive rate |
|---|---|---|---|---|---|
| Rule-based baseline (3 fields) | 54.3% | 98.7% | 20.0% | 33.3% | 0.3% |
| Isolation Forest, 40 features | 81.6% | 93.1% | 73.2% | 81.9% | 7.2% |
| Local Outlier Factor, 40 features | 83.2% | 85.7% | 84.5% | 85.1% | 18.7% |
| Isolation Forest, 7 features | 80.1% | 88.8% | 74.5% | 81.0% | 12.5% |
| Isolation Forest, 7 features, live cutoff -0.05 | 77.9% | 97.3% | 63.0% | 76.5% | 2.3% |
| Local Outlier Factor, 7 features | 81.5% | 86.0% | 80.6% | 83.2% | 17.3% |
