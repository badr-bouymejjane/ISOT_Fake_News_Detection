"""
dataset.py
PyTorch Dataset, vocabulary builder, GloVe embedding loader, and DataLoader
factory for the ISOT Fake News Detection dataset (eHCAN adaptation).
"""

from __future__ import annotations

import pickle
from collections import Counter
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
from sklearn.preprocessing import StandardScaler
from torch.utils.data import DataLoader, Dataset

PAD_TOKEN = "<PAD>"
UNK_TOKEN = "<UNK>"
PAD_IDX = 0
UNK_IDX = 1

STYLISTIC_COLUMNS = [
    "capital_letters",
    "word_count",
    "digit_count",
    "period_count",
    "exclamation_count",
    "question_count",
    "noun_count",
    "adjective_count",
    "verb_count",
    "pronoun_count",
    "proper_noun_count",
    "adverb_count",
]
SENTIMENT_COLUMNS = ["vader_compound"]
FEATURE_COLUMNS = STYLISTIC_COLUMNS + SENTIMENT_COLUMNS  # 13 features total


def verify_no_leakage(
    train_ids: set[int],
    val_ids: set[int],
    test_ids: set[int],
    split_ids_df: Optional[pd.DataFrame] = None,
) -> None:
    """Verify strict disjointness between train, validation, and test IDs."""
    assert len(train_ids.intersection(val_ids)) == 0, "Data leakage between train and val!"
    assert len(train_ids.intersection(test_ids)) == 0, "Data leakage between train and test!"
    assert len(val_ids.intersection(test_ids)) == 0, "Data leakage between val and test!"

    if split_ids_df is not None:
        split_map = dict(zip(split_ids_df["id"].astype(int), split_ids_df["split"]))
        assert all(split_map.get(i) == "train" for i in train_ids), "Mismatch with split_ids.csv (train)"
        assert all(split_map.get(i) == "val" for i in val_ids), "Mismatch with split_ids.csv (val)"
        assert all(split_map.get(i) == "test" for i in test_ids), "Mismatch with split_ids.csv (test)"


def build_vocabulary(
    hierarchical_data: Dict[int, dict],
    train_ids: List[int],
    min_freq: int = 2,
    max_vocab_size: Optional[int] = None,
    lowercase: bool = True,
) -> Dict[str, int]:
    """
    Build word -> integer ID vocabulary strictly from training articles.
    Reserves 0 for <PAD> and 1 for <UNK>.
    """
    counter: Counter[str] = Counter()
    for doc_id in train_ids:
        sentences = hierarchical_data[doc_id]["sentences"]
        for sent in sentences:
            for token in sent:
                w = token.lower() if lowercase else token
                counter[w] += 1

    vocab: Dict[str, int] = {PAD_TOKEN: PAD_IDX, UNK_TOKEN: UNK_IDX}
    most_common = counter.most_common()
    for word, freq in most_common:
        if freq < min_freq:
            continue
        if max_vocab_size is not None and len(vocab) >= max_vocab_size:
            break
        if word not in vocab:
            vocab[word] = len(vocab)

    return vocab


def load_glove_embeddings(
    glove_path: str | Path,
    vocab: Dict[str, int],
    embedding_dim: int = 100,
    seed: int = 42,
) -> Tuple[np.ndarray, float]:
    """
    Load GloVe vectors for the vocabulary.
    Returns (embedding_matrix of shape [vocab_size, embedding_dim], coverage_ratio).
    """
    rng = np.random.default_rng(seed)
    embedding_matrix = rng.normal(
        loc=0.0, scale=0.05, size=(len(vocab), embedding_dim)
    ).astype(np.float32)
    embedding_matrix[PAD_IDX] = np.zeros(embedding_dim, dtype=np.float32)

    glove_path = Path(glove_path)
    if not glove_path.exists():
        raise FileNotFoundError(f"GloVe file not found: {glove_path}")

    found = 0
    with open(glove_path, "r", encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip().split(" ")
            word = parts[0]
            if word in vocab:
                vec = np.asarray(parts[1:], dtype=np.float32)
                if vec.shape[0] == embedding_dim:
                    embedding_matrix[vocab[word]] = vec
                    found += 1

    non_special = max(len(vocab) - 2, 1)
    coverage = found / non_special
    return embedding_matrix, coverage


def encode_article(
    sentences: List[List[str]],
    vocab: Dict[str, int],
    max_sentences: int = 30,
    max_words: int = 50,
    lowercase: bool = True,
) -> np.ndarray:
    """Convert hierarchical token lists into a padded [max_sentences, max_words] int64 array."""
    arr = np.full((max_sentences, max_words), PAD_IDX, dtype=np.int64)
    for s_idx, sent in enumerate(sentences[:max_sentences]):
        for w_idx, token in enumerate(sent[:max_words]):
            w = token.lower() if lowercase else token
            arr[s_idx, w_idx] = vocab.get(w, UNK_IDX)
    return arr


class ISOTHierarchicalDataset(Dataset):
    """PyTorch Dataset returning (text_ids [S, W], features [13], label [1]) aligned by article ID."""

    def __init__(
        self,
        ids: List[int],
        hierarchical_data: Dict[int, dict],
        features_df: pd.DataFrame,
        vocab: Dict[str, int],
        max_sentences: int = 30,
        max_words: int = 50,
        lowercase: bool = True,
    ) -> None:
        self.ids = [int(i) for i in ids]
        self.max_sentences = max_sentences
        self.max_words = max_words

        # Index features by id for unambiguous lookup
        feat_indexed = features_df.set_index("id")

        self.texts = np.zeros((len(self.ids), max_sentences, max_words), dtype=np.int64)
        self.features = np.zeros((len(self.ids), len(FEATURE_COLUMNS)), dtype=np.float32)
        self.labels = np.zeros((len(self.ids), 1), dtype=np.float32)

        for idx, doc_id in enumerate(self.ids):
            entry = hierarchical_data[doc_id]
            feat_row = feat_indexed.loc[doc_id]

            lbl_hier = int(entry["label"])
            lbl_feat = int(feat_row["label"])
            assert lbl_hier == lbl_feat, f"Label mismatch for id={doc_id}: {lbl_hier} vs {lbl_feat}"

            self.texts[idx] = encode_article(
                entry["sentences"],
                vocab=vocab,
                max_sentences=max_sentences,
                max_words=max_words,
                lowercase=lowercase,
            )
            self.features[idx] = feat_row[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
            self.labels[idx, 0] = float(lbl_hier)

    def __len__(self) -> int:
        return len(self.ids)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        return (
            torch.from_numpy(self.texts[idx]),
            torch.from_numpy(self.features[idx]),
            torch.from_numpy(self.labels[idx]),
        )


def prepare_isot_datasets(
    data_dir: str | Path = "data_isot",
    glove_path: str | Path = "embeddings/glove.6B.100d.txt",
    min_freq: int = 2,
    max_vocab_size: Optional[int] = None,
    embedding_dim: int = 100,
    batch_size: int = 4,
    num_workers: int = 0,
    seed: int = 42,
) -> dict:
    """
    Load Student 1 artifacts, verify IDs & zero leakage, build train-only vocab
    and StandardScaler, load GloVe embeddings, and construct PyTorch DataLoaders.
    """
    data_dir = Path(data_dir)

    train_df = pd.read_csv(data_dir / "train_processed.csv", usecols=["id", "label"])
    val_df = pd.read_csv(data_dir / "val_processed.csv", usecols=["id", "label"])
    test_df = pd.read_csv(data_dir / "test_processed.csv", usecols=["id", "label"])
    split_ids_df = pd.read_csv(data_dir / "split_ids.csv")
    features_df = pd.read_csv(data_dir / "isot_features.csv")

    with open(data_dir / "hierarchical_articles.pkl", "rb") as f:
        hier_obj = pickle.load(f)

    max_sentences = int(hier_obj["max_sentences"])
    max_words = int(hier_obj["max_words"])
    hierarchical_data = hier_obj["data"]

    train_ids = train_df["id"].astype(int).tolist()
    val_ids = val_df["id"].astype(int).tolist()
    test_ids = test_df["id"].astype(int).tolist()

    verify_no_leakage(
        set(train_ids),
        set(val_ids),
        set(test_ids),
        split_ids_df=split_ids_df,
    )

    # Build vocabulary strictly from training data
    vocab = build_vocabulary(
        hierarchical_data=hierarchical_data,
        train_ids=train_ids,
        min_freq=min_freq,
        max_vocab_size=max_vocab_size,
        lowercase=True,
    )

    # Fit feature scaler strictly on training data
    feat_indexed = features_df.set_index("id")
    scaler = StandardScaler()
    scaler.fit(feat_indexed.loc[train_ids, FEATURE_COLUMNS].to_numpy(dtype=np.float32))

    scaled_features_df = features_df.copy()
    scaled_features_df[FEATURE_COLUMNS] = scaler.transform(
        features_df[FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    )

    embedding_matrix, glove_coverage = load_glove_embeddings(
        glove_path=glove_path,
        vocab=vocab,
        embedding_dim=embedding_dim,
        seed=seed,
    )

    train_dataset = ISOTHierarchicalDataset(
        ids=train_ids,
        hierarchical_data=hierarchical_data,
        features_df=scaled_features_df,
        vocab=vocab,
        max_sentences=max_sentences,
        max_words=max_words,
    )
    val_dataset = ISOTHierarchicalDataset(
        ids=val_ids,
        hierarchical_data=hierarchical_data,
        features_df=scaled_features_df,
        vocab=vocab,
        max_sentences=max_sentences,
        max_words=max_words,
    )
    test_dataset = ISOTHierarchicalDataset(
        ids=test_ids,
        hierarchical_data=hierarchical_data,
        features_df=scaled_features_df,
        vocab=vocab,
        max_sentences=max_sentences,
        max_words=max_words,
    )

    generator = torch.Generator().manual_seed(seed)
    train_loader = DataLoader(
        train_dataset,
        batch_size=batch_size,
        shuffle=True,
        num_workers=num_workers,
        generator=generator,
    )
    val_loader = DataLoader(
        val_dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
    )
    test_loader = DataLoader(
        test_dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
    )

    return {
        "train_loader": train_loader,
        "val_loader": val_loader,
        "test_loader": test_loader,
        "train_dataset": train_dataset,
        "val_dataset": val_dataset,
        "test_dataset": test_dataset,
        "vocab": vocab,
        "embedding_matrix": embedding_matrix,
        "glove_coverage": glove_coverage,
        "scaler": scaler,
        "max_sentences": max_sentences,
        "max_words": max_words,
        "num_features": len(FEATURE_COLUMNS),
    }


if __name__ == "__main__":
    bundle = prepare_isot_datasets(batch_size=4)
    print(f"Vocab size: {len(bundle['vocab'])}")
    print(f"GloVe coverage: {bundle['glove_coverage']:.2%}")
    print(f"Train samples: {len(bundle['train_dataset'])}")
    print(f"Val samples:   {len(bundle['val_dataset'])}")
    print(f"Test samples:  {len(bundle['test_dataset'])}")
    x_text, x_feat, y = next(iter(bundle["train_loader"]))
    print("Batch text shape:", tuple(x_text.shape))
    print("Batch feat shape:", tuple(x_feat.shape))
    print("Batch label shape:", tuple(y.shape))
