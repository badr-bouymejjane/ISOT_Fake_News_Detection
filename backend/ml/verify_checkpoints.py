"""CPU checkpoint parity on a reproducible held-out tensor sample, not raw text."""
import csv
import json
from pathlib import Path
import numpy as np
import torch
from .architecture import eHCAN

ROOT = Path(__file__).resolve().parents[2] / 'artifacts'

def main():
    torch.set_num_threads(2)
    vocab = json.loads((ROOT/'preprocessing/vocab.json').read_text(encoding='utf-8'))
    config = json.loads((ROOT/'preprocessing/training_config.json').read_text(encoding='utf-8'))
    expected = {'embed_dim':100,'gru_units':128,'cnn_filters':128,'kernel_size':5,'attention_dim':128,'meta_hidden':64,'dropout':0.3,'meta_dim':13,'max_sentences':30,'max_words':50,'threshold':0.5}
    assert vocab['<pad>'] == 0 and vocab['<unk>'] == 1
    with np.load(ROOT/'evaluation/test.npz', allow_pickle=False) as data:
        indices = np.random.default_rng(42).choice(len(data['y']), 20, replace=False)
        x = data['X'][indices].copy(); f = data['feats'][indices].astype(np.float32); ids = data['row_id'][indices]
    if config['remove_reuters_from_text']:
        # Exact training notebook operation: compact words within each sentence.
        flat = x.reshape(-1,x.shape[-1]); keep = (flat != 0) & ~np.isin(flat,config['reuters_token_ids'])
        packed = np.take_along_axis(flat,np.argsort(~keep,axis=1,kind='stable'),axis=1)
        packed[np.arange(flat.shape[1])[None,:] >= keep.sum(axis=1)[:,None]] = 0
        x = packed.reshape(x.shape)
    with (ROOT/'evaluation/test_predictions_ehcan_full.csv').open(encoding='utf-8',newline='') as fh:
        saved = {int(row['row_id']):row for row in csv.DictReader(fh)}
    reference = np.array([float(saved[int(i)]['probability_real']) for i in ids])
    for name, use_meta in [('ehcan_text_only',False),('ehcan_full',True)]:
        checkpoint = torch.load(ROOT/'models'/f'{name}.pth',map_location='cpu',weights_only=True)
        assert checkpoint['vocab_size'] == len(vocab)
        assert checkpoint['model_config'] == {**expected,'use_meta':use_meta}, checkpoint['model_config']
        assert checkpoint['feature_names'] == config['feature_names']
        model = eHCAN(len(vocab),13,use_meta)
        model.load_state_dict(checkpoint['model_state_dict'],strict=True)
        model.eval()
        with torch.inference_mode():
            logits, sent, word = model(torch.from_numpy(x.astype(np.int64)),torch.from_numpy(f),return_attention=True)
            scores = torch.sigmoid(logits).numpy()
        assert np.isfinite(scores).all() and torch.isfinite(sent).all() and torch.isfinite(word).all()
        print(name, 'strict checkpoint load OK', 'attention shapes:', tuple(sent.shape), tuple(word.shape))
        if use_meta:
            delta = np.abs(scores-reference)
            labels = np.array([int(saved[int(i)]['predicted_label']) for i in ids])
            print('Full model max absolute score difference:',float(delta.max()))
            print('Saved label agreement:',int(((scores>=0.5)==labels).sum()),'/',len(ids))
            assert np.allclose(scores,reference,atol=1e-4,rtol=1e-4), 'Score parity failed'
            assert np.array_equal(scores>=0.5,labels), 'Label parity failed'
    print('CHECKPOINT SAMPLE VERIFICATION PASSED')

if __name__ == '__main__':
    main()
