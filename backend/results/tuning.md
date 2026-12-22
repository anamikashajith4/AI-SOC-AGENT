### Isolation Forest on KDDTest+ (scored once)
Settings chosen on a KDDTrain+ validation set: onehot encoding, 300 trees, max_samples=2048.

ROC AUC on KDDTest+: report-1 model 0.9392, tuned model 0.9541

| Configuration | Accuracy | Precision | Recall | False-positive rate |
|---|---|---|---|---|
| Report 1 model, default cutoff | 81.6% | 93.1% | 73.2% | 7.2% |
| Tuned model, cutoff for 1% false alarms | 78.2% | 98.0% | 63.0% | 1.7% |
| Tuned model, cutoff for 2% false alarms | 79.6% | 94.2% | 68.4% | 5.5% |
| Tuned model, cutoff for 5% false alarms | 81.3% | 93.2% | 72.5% | 7.0% |
