"""Load trusted local training artifacts, never uploaded user models."""
import json
import joblib
import torch
from .architecture import eHCAN
from .preprocessing import ROOT

MODEL_IDS = ('tfidf-lr', 'ehcan-text', 'ehcan-full')

class ModelLoader:
    def __init__(self, root=ROOT):
        self.root = root
        self.config = json.loads((root/'preprocessing/training_config.json').read_text(encoding='utf-8'))
        vocab = json.loads((root/'preprocessing/vocab.json').read_text(encoding='utf-8'))
        self.threshold = float(self.config['threshold'])
        if self.threshold != 0.5 or vocab['<pad>'] != 0 or vocab['<unk>'] != 1:
            raise ValueError('Unexpected training configuration')
        # Joblib uses pickle: load only the verified package from your colleague.
        baseline = joblib.load(root/'models/tfidf_logistic_baseline.joblib')
        self.vectorizer = baseline['vectorizer']
        self.classifier = baseline['classifier']
        if list(self.classifier.classes_) != [0, 1]:
            raise ValueError('Unexpected baseline label order')
        self.neural = {}
        expected = dict(embed_dim=100, gru_units=128, cnn_filters=128, kernel_size=5,
                        attention_dim=128, meta_hidden=64, dropout=0.3, meta_dim=13,
                        max_sentences=30, max_words=50, threshold=0.5)
        for key, name, use_meta in [('ehcan-text','ehcan_text_only',False),('ehcan-full','ehcan_full',True)]:
            ck = torch.load(root/'models'/f'{name}.pth', map_location='cpu', weights_only=True)
            if ck['vocab_size'] != len(vocab) or ck['model_config'] != {**expected,'use_meta':use_meta} or ck['feature_names'] != self.config['feature_names']:
                raise ValueError(f'Checkpoint configuration mismatch: {key}')
            model = eHCAN(len(vocab),13,use_meta)
            model.load_state_dict(ck['model_state_dict'], strict=True)
            self.neural[key] = model.eval()
