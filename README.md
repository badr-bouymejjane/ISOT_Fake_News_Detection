# ISOT Fake News Detection — eHCAN Adaptation

Implementation, training, and evaluation of **eHCAN (enhanced Hierarchical Convolutional Attention Network)** adapted for binary fake news detection (**Fake** vs. **Real**) on the **ISOT Fake News Dataset**, inspired by:

> *Enhancing hierarchical attention networks with CNN and stylistic features for fake news detection*

---

## 1. Architecture Overview

The model combines hierarchical text representation with stylistic and sentiment features:

1. **Word Embedding**: Pre-trained **GloVe 100d** (`glove.6B.100d.txt`, `81.75%` vocabulary coverage on the `62,033`-token training vocabulary).
2. **Word Encoder** (per sentence, max `50` words):
   - Bidirectional GRU (`hidden_size=128` per direction → `256`)
   - 1D CNN (`filters=128`, `kernel_size=5`, `padding=2`) + `ReLU`
   - **Skip Connection** (concatenation of BiGRU and CNN outputs → `384`)
   - **Masked Word Attention** (ignoring `<PAD>` tokens)
3. **Sentence Encoder** (per article, max `30` sentences):
   - Bidirectional GRU (`hidden_size=128` per direction → `256`)
   - 1D CNN (`filters=128`, `kernel_size=5`, `padding=2`) + `ReLU`
   - **Skip Connection** (concatenation → `384`)
   - **Masked Sentence Attention** (ignoring empty/padded sentences)
4. **Stylistic & Sentiment Feature Encoder**:
   - `12` stylistic/POS features (`capital_letters`, `word_count`, `digit_count`, `period_count`, `exclamation_count`, `question_count`, `noun_count`, `adjective_count`, `verb_count`, `pronoun_count`, `proper_noun_count`, `adverb_count`) + `1` **VADER** `vader_compound` score (`13` features total, standardized with `StandardScaler` fit strictly on the training split)
   - FeedForward MLP (`13 → 64 → 64`)
5. **Fusion & Classification**:
   - Concatenation of the article representation (`384`) and feature representation (`64`) → `448`
   - FeedForward classifier (`448 → 128 → 1`) trained with `BCEWithLogitsLoss` (`p >= 0.5 → Real`, `p < 0.5 → Fake`)

---

## 2. Dataset & Preprocessing

Raw ISOT CSVs (`data/True.csv` and `data/Fake.csv`) are preprocessed into `data_isot/` with strict ID alignment and zero train/val/test leakage:

- **Deduplication**: `39,105` unique articles (`17,908` Fake, `21,197` Real)
- **Stratified Splits**:
  - Train: `27,373` articles (used exclusively to build the vocabulary and fit `StandardScaler` / `TfidfVectorizer`)
  - Validation: `5,866` articles (used for early stopping)
  - Test: `5,866` articles (held out for final evaluation)
- **Hierarchical Adaptation**: `MAX_SENTENCES = 30`, `MAX_WORDS = 50` (adapted for full ISOT news articles, compared to `80 × 170` in the paper's tweet setting).

---

## 3. Repository Structure

```text
ISOT_Fake_News_Detection/
├── preprocessing.ipynb      # Data cleaning, deduplication, splitting & hierarchical tokenization
├── feature_extraction.py    # 12 stylistic/POS features (spaCy) + VADER sentiment extraction
├── dataset.py               # ID-aligned PyTorch Dataset, train-only vocab, GloVe loader & DataLoaders
├── model.py                 # eHCAN architecture (Word/Sentence BiGRU+CNN+Attention + FeatureEncoder)
├── train.py                 # Training pipeline for TF-IDF+LR, eHCAN Text Only, and eHCAN Full
├── evaluate.py              # Metrics, confusion matrices, learning curves & attention interpretability
└── results/
    ├── metrics.txt              # Full test metrics & classification reports
    ├── confusion_matrix.png     # Side-by-side confusion matrices
    ├── training_curves.png      # Train/Val BCE loss & F1 curves
    ├── histories.json           # Per-epoch training & validation metrics
    └── attention_examples.txt   # Sample word & sentence attention weights
```

---

## 4. Setup & Reproduction

```bash
# 1. Create virtual environment and install dependencies
python -m venv .venv
source .venv/bin/activate
pip install torch pandas numpy scikit-learn matplotlib seaborn tqdm spacy nltk
python -m spacy download en_core_web_sm

# 2. Place ISOT True.csv and Fake.csv in data/ and run preprocessing.ipynb, then extract features:
python feature_extraction.py --input data_isot/isot_processed.csv --output data_isot/isot_features.csv

# 3. Download GloVe 6B 100d embeddings to embeddings/glove.6B.100d.txt
# 4. Run all three experiments (TF-IDF+LR, eHCAN Text Only, eHCAN + Stylistic + VADER):
python train.py --batch-size 4 --max-epochs 50 --patience 3
```

---

## 5. Experimental Results (Test Set — `5,866` Articles)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
|---|---:|---:|---:|---:|---:|
| TF-IDF + Logistic Regression | 0.9906 | 0.9866 | 0.9962 | 0.9914 | 0.9996 |
| eHCAN Text Only | 0.9986 | 0.9991 | 0.9984 | 0.9987 | 0.9998 |
| **eHCAN + Stylistic + VADER** | **0.9993** | **0.9997** | **0.9991** | **0.9994** | **1.0000** |

### Training Hyperparameters
- **Embedding**: GloVe 100d (fine-tuned)
- **BiGRU hidden size**: `128` | **CNN**: `128` filters, `kernel_size=5` | **Dropout**: `0.3`
- **Optimizer**: `Adam(lr=1e-3)` | **Batch size**: `4` | **Loss**: `BCEWithLogitsLoss`
- **Early Stopping**: `patience=3` on validation loss (`eHCAN Text Only` stopped at epoch 5, best at epoch 2 with `val_loss=0.0045`; `eHCAN + Stylistic + VADER` stopped at epoch 6, best at epoch 3 with `val_loss=0.0029`)

### Key Observations
- **Impact of Stylistic + VADER Features**: Adding the `13` stylistic and sentiment features lowered the best validation loss (`0.0045 → 0.0029`) and halved the remaining test errors compared to `eHCAN Text Only` (`0.9986 → 0.9993` accuracy).
- **Attention Interpretability**: Sample attention weights in `results/attention_examples.txt` show the model attending strongly to news-agency datelines (`reuters`, `taipei`) on Real articles and opinionated/polemical phrasing (`trashing`, `said`) on Fake articles.
- **Note on ISOT**: Because ISOT Real articles largely originate from Reuters, high scores (`>99.9%`) reflect an adaptation of eHCAN to ISOT's editorial structure and should not be directly compared to the original paper's PAN2020 or FakeNewsNet benchmarks.
