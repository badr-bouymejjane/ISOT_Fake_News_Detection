
"""
feature_extraction.py
Feature extraction for the ISOT Fake News Dataset.

Input:
    A CSV containing at least:
        id, title, text, label

Output:
    A CSV containing 12 stylistic/statistical features + VADER compound sentiment.

The 12 stylistic features follow the feature families described in the supplied
eHCAN paper:
    1. capital_letters
    2. word_count
    3. digit_count
    4. period_count
    5. exclamation_count
    6. question_count
    7. noun_count
    8. adjective_count
    9. verb_count
   10. pronoun_count
   11. proper_noun_count
   12. adverb_count

Sentiment:
    vader_compound

Required packages:
    pandas, numpy, tqdm, spacy, nltk
    spaCy model: en_core_web_sm
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path
from typing import Iterable

import numpy as np
import pandas as pd
from tqdm.auto import tqdm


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


def _load_spacy():
    import spacy

    try:
        return spacy.load(
            "en_core_web_sm",
            disable=["parser", "ner", "lemmatizer", "textcat"],
        )
    except OSError as exc:
        raise RuntimeError(
            "spaCy model 'en_core_web_sm' is not installed. "
            "Run: python -m spacy download en_core_web_sm"
        ) from exc


def _load_vader():
    from nltk.sentiment import SentimentIntensityAnalyzer
    import nltk

    try:
        return SentimentIntensityAnalyzer()
    except LookupError:
        nltk.download("vader_lexicon", quiet=True)
        return SentimentIntensityAnalyzer()


def safe_text(value) -> str:
    if pd.isna(value):
        return ""
    return str(value)


def count_basic_features(text: str) -> dict:
    """Extract the six character/lexical features."""
    text = safe_text(text)

    # Words are whitespace-delimited tokens for the simple word-count feature.
    words = re.findall(r"\b\w+\b", text, flags=re.UNICODE)

    return {
        "capital_letters": sum(ch.isupper() for ch in text),
        "word_count": len(words),
        "digit_count": sum(ch.isdigit() for ch in text),
        "period_count": text.count("."),
        "exclamation_count": text.count("!"),
        "question_count": text.count("?"),
    }


def extract_features(
    df: pd.DataFrame,
    text_column: str = "article",
    batch_size: int = 32,
) -> pd.DataFrame:
    """
    Extract 12 stylistic/statistical features and VADER compound sentiment.

    Returns one row per input article, preserving the input order.
    """
    if text_column not in df.columns:
        raise ValueError(f"Column '{text_column}' is missing from the dataframe.")

    nlp = _load_spacy()
    sia = _load_vader()

    rows = []
    texts = [safe_text(x) for x in df[text_column].tolist()]

    print("Extracting basic lexical/character features...")
    basic = [count_basic_features(t) for t in tqdm(texts)]

    print("Extracting POS features with spaCy...")
    docs = nlp.pipe(texts, batch_size=batch_size)

    for doc, b, text in tqdm(
        zip(docs, basic, texts),
        total=len(texts),
    ):
        pos_counts = {
            "noun_count": 0,
            "adjective_count": 0,
            "verb_count": 0,
            "pronoun_count": 0,
            "proper_noun_count": 0,
            "adverb_count": 0,
        }

        for token in doc:
            # spaCy universal POS tags
            if token.pos_ == "NOUN":
                pos_counts["noun_count"] += 1
            elif token.pos_ == "ADJ":
                pos_counts["adjective_count"] += 1
            elif token.pos_ == "VERB":
                pos_counts["verb_count"] += 1
            elif token.pos_ == "PRON":
                pos_counts["pronoun_count"] += 1
            elif token.pos_ == "PROPN":
                pos_counts["proper_noun_count"] += 1
            elif token.pos_ == "ADV":
                pos_counts["adverb_count"] += 1

        sentiment = sia.polarity_scores(text)["compound"]

        row = {**b, **pos_counts, "vader_compound": float(sentiment)}
        rows.append(row)

    return pd.DataFrame(rows, index=df.index)


def run_feature_extraction(
    input_csv: str,
    output_csv: str,
    text_column: str = "article",
    batch_size: int = 32,
) -> pd.DataFrame:
    df = pd.read_csv(input_csv)
    features = extract_features(df, text_column=text_column, batch_size=batch_size)

    # Keep the ID/label for an unambiguous join with the processed dataset.
    id_cols = [c for c in ["id", "label"] if c in df.columns]
    result = pd.concat(
        [df[id_cols].reset_index(drop=True), features.reset_index(drop=True)],
        axis=1,
    )

    Path(output_csv).parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(output_csv, index=False)
    print(f"Saved: {output_csv}")
    print(f"Shape: {result.shape}")

    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Processed CSV input")
    parser.add_argument("--output", required=True, help="Feature CSV output")
    parser.add_argument("--text-column", default="article")
    parser.add_argument("--batch-size", type=int, default=32)
    args = parser.parse_args()

    run_feature_extraction(
        input_csv=args.input,
        output_csv=args.output,
        text_column=args.text_column,
        batch_size=args.batch_size,
    )


if __name__ == "__main__":
    main()
