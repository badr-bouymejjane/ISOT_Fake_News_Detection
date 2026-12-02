"""Standalone article prediction; no HTTP or database coupling."""
import numpy as np
import torch
from .model_loader import ModelLoader, MODEL_IDS
from .preprocessing import ArticlePreprocessor, ROOT, split_sentences, tokenize

class Predictor:
    def __init__(self, root=ROOT, *, processor=None):
        torch.set_num_threads(2)
        self.loader = ModelLoader(root)
        self.processor = processor if processor is not None else ArticlePreprocessor(root)

    def predict(self, headline, body, *, already_clean=False, models=MODEL_IDS, include_attention=True):
        if not isinstance(headline,str) or not isinstance(body,str) or not headline.strip() or not body.strip() or len(headline)>500 or len(body)>100000:
            raise ValueError('Invalid article headline or body')
        prepared = self.processor.prepare(headline, body, already_clean=already_clean)
        return self.predict_prepared(prepared, models=models, include_attention=include_attention)

    def predict_prepared(self, prepared, *, models=MODEL_IDS, include_attention=True):
        models = tuple(models)
        if not models or len(set(models)) != len(models) or not set(models).issubset(MODEL_IDS):
            raise ValueError('Invalid model selection')
        primary = next(m for m in reversed(MODEL_IDS) if m in models)
        attention = None
        predictions = []
        x = torch.as_tensor(prepared['X'], dtype=torch.long).unsqueeze(0)
        f = torch.as_tensor(prepared['features'], dtype=torch.float32).unsqueeze(0)
        if x.shape != (1,30,50) or f.shape != (1,13) or not torch.isfinite(f).all():
            raise ValueError('Invalid model inputs')
        if not x.ne(0).any():
            raise ValueError('No tokens remain after preprocessing')
        with torch.inference_mode():
            for model_id in models:
                if model_id == 'tfidf-lr':
                    score = float(self.loader.classifier.predict_proba(self.loader.vectorizer.transform([prepared['baseline_text']]))[0,1])
                    score_type = 'Logistic regression Real-class probability (not factual certainty)'
                else:
                    logits, sent, word = self.loader.neural[model_id](x,f,return_attention=True)
                    score = float(torch.sigmoid(logits)[0])
                    score_type = 'Sigmoid Real-class score (not calibrated factual probability)'
                    if include_attention and model_id == primary:
                        if not torch.isfinite(sent).all() or not torch.isfinite(word).all():
                            raise ValueError('Nonfinite attention')
                        sentences = []
                        for j, sentence, tokens in prepared['alignment']:
                            if not tokens:
                                continue
                            if len(tokens) != int(x[0,j].ne(0).sum()):
                                raise ValueError('Attention alignment mismatch')
                            sentences.append({'text': ' '.join(tokens), 'weight': float(sent[0,j]),
                                              'words': [{'text': t, 'weight': float(word[0,j,k])} for k,t in enumerate(tokens)]})
                        attention = {'modelId': model_id, 'sentences': sentences,
                                     'note': 'Actual model attention on normalized retained tokens; padding and removed tokens omitted. Attention is not a causal explanation or factual evidence.'}
                if not np.isfinite(score) or not 0 <= score <= 1:
                    raise ValueError('Invalid model score')
                predictions.append({'modelId':model_id,'label':int(score>=self.loader.threshold),'rawScore':score,'scoreType':score_type})
        s = prepared['sentiment']
        all_sentences = split_sentences(prepared['article'])
        original_words = sum(len(tokenize(t)) for t in all_sentences)
        processed_words = int(x.ne(0).sum())
        truncation = {'applied':len(all_sentences)>30 or any(len(tokenize(t))>50 for t in all_sentences[:30]),
                      'originalWords':original_words,'processedWords':processed_words,
                      'originalSentences':len(all_sentences),'processedSentences':int(x.ne(0).any(-1).sum()),
                      'note':'Neural input counts use normalized headline plus body tokens (including punctuation). Retained counts exclude removed source tokens and padding. TF-IDF and linguistic features use the full prepared text.'}
        return {'primaryModel':primary,'predictions':predictions,'attention':attention,
                'sentiment':{'positive':float(s['pos']),'neutral':float(s['neu']),'negative':float(s['neg']),'compound':float(s['compound'])},
                'truncation':truncation}
