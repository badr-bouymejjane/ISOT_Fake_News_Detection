"""Compare reconstructed preprocessing with saved test data. No retraining."""
import csv
import json
import numpy as np
from .preprocessing import ROOT, ArticlePreprocessor, prepare_article, encode_article, split_sentences, tokenize

def main():
    folder = ROOT / 'preprocessing'
    vocab = json.loads((folder/'vocab.json').read_text(encoding='utf-8'))
    assert split_sentences('Sen. Smith met the U.S. Senate. He said no! Then he left.') == ['Sen. Smith met the U.S. Senate.', 'He said no!', 'Then he left.']
    assert tokenize("Don't stop, 3.5% now") == ["don't", 'stop', ',', '3.5', '%', 'now']
    with (ROOT/'evaluation/test.csv').open(encoding='utf-8', newline='') as f:
        rows = list(csv.DictReader(f))
    with np.load(ROOT/'evaluation/test.npz', allow_pickle=False) as z:
        indices = np.random.default_rng(42).choice(len(rows), 20, replace=False)
        saved_x = z['X'][indices]; saved_f = z['feats'][indices]; ids = z['row_id'][indices]
    for k, i in enumerate(indices):
        row = rows[i]
        assert int(row['row_id']) == ids[k]
        article = prepare_article(row['title_clean'], row['text_clean'], already_clean=True)
        assert article == row['article'], f'Article construction mismatch: {ids[k]}'
        x, _ = encode_article(article, vocab)
        assert np.array_equal(x, saved_x[k]), f'Token mismatch: {ids[k]}'
    print('Article construction and token parity: 20/20', flush=True)
    processor = ArticlePreprocessor()
    mismatches = {n: 0 for n in processor.names}
    max_delta = 0.0
    for k, i in enumerate(indices):
        row = rows[i]
        raw, _ = processor.raw_features(row['article'])
        for name in processor.names:
            mismatches[name] += int(not np.isclose(raw[name], float(row[name]), rtol=0, atol=1e-6))
        actual = processor.scale(raw)
        max_delta = max(max_delta, float(np.max(np.abs(actual-saved_f[k]))))
    print('Raw feature mismatches:', mismatches)
    print('Maximum scaled feature difference:', max_delta)
    if any(mismatches.values()) or max_delta > 1e-5:
        raise SystemExit('FEATURE PARITY FAILED: verify spaCy and VADER training versions before integration.')
    print('PREPROCESSING SAMPLE VERIFICATION PASSED')

if __name__ == '__main__':
    main()
