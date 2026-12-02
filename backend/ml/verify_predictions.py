"""Check 100 held-out rows from cleaned text; compare baseline on entire held-out split."""
import csv
import json
import numpy as np
from sklearn.metrics import accuracy_score, roc_auc_score, confusion_matrix
from .preprocessing import ROOT, baseline_text
from .predictor import Predictor


def main():
    with (ROOT/'evaluation/test.csv').open(encoding='utf-8',newline='') as f:
        rows=list(csv.DictReader(f))
    with (ROOT/'evaluation/test_predictions_ehcan_full.csv').open(encoding='utf-8',newline='') as f:
        saved={int(r['row_id']):r for r in csv.DictReader(f)}
    metrics=json.loads((ROOT/'evaluation/metrics.json').read_text(encoding='utf-8'))
    predictor=Predictor()
    labels=np.array([int(r['label']) for r in rows])
    baseline=predictor.loader.classifier.predict_proba(predictor.loader.vectorizer.transform([baseline_text(r['article']) for r in rows]))[:,1]
    acc=accuracy_score(labels,baseline>=.5); auc=roc_auc_score(labels,baseline)
    print(f'Baseline full test: accuracy={acc:.10f}, AUC={auc:.10f}',flush=True)
    assert np.isclose(acc,metrics['tfidf']['accuracy'],rtol=0,atol=1e-10)
    assert np.isclose(auc,metrics['tfidf']['roc_auc'],rtol=0,atol=1e-6)
    assert confusion_matrix(labels,baseline>=.5).tolist()==metrics['tfidf']['confusion_matrix']
    indices=np.random.default_rng(42).choice(len(rows),100,replace=False)
    max_delta=0.0
    for k,i in enumerate(indices):
        r=rows[i]; ref=saved[int(r['row_id'])]
        result=predictor.predict(r['title_clean'],r['text_clean'],already_clean=True)
        p={p['modelId']:p for p in result['predictions']}
        full=p['ehcan-full']; delta=abs(full['rawScore']-float(ref['probability_real']))
        max_delta=max(max_delta,delta)
        assert delta<=1e-4 and full['label']==int(ref['predicted_label']),r['row_id']
        assert abs(p['tfidf-lr']['rawScore']-baseline[i])<=1e-8
        att=result['attention']; assert att['modelId']=='ehcan-full'
        assert abs(sum(s['weight'] for s in att['sentences'])-1)<1e-5
        assert all(abs(sum(w['weight'] for w in s['words'])-1)<1e-5 for s in att['sentences'])
        if (k+1)%20==0: print(f'Verified {k+1}/100 cleaned articles',flush=True)
    print('Full-model maximum score difference:',max_delta)
    print('Raw input smoke test (synthetic text; not a factual verdict):')
    result=predictor.predict('Synthetic integration test','A fictional committee met to discuss a proposed community project. The group agreed to review the proposal next month.')
    print(json.dumps({k:v for k,v in result.items() if k!='attention'},indent=2,allow_nan=False))
    print('UNIFIED PREDICTOR VERIFICATION PASSED')

if __name__=='__main__':
    main()
