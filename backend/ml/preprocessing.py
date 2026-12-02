"""Inference preprocessing adapted from supplied preprocessing v4, cells 8, 12, 16, 24, 28, 30, and training cell 6."""
import re, html, unicodedata, json
from pathlib import Path
from collections import Counter
import numpy as np
import pandas as pd
import joblib

INCLUDE_TITLE = True
MASK_RESIDUAL_AGENCY_NAMES = False
MAX_SENTENCES, MAX_WORDS = 30, 50
ROOT = Path(__file__).resolve().parents[2] / "artifacts"

CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2060\ufeff]")
HTML_TAG_RE = re.compile(r"</?[A-Za-z][^>]{0,200}>")
URL_RE = re.compile(r"(?:https?://|www\.)\S+", re.I)
WS_RE = re.compile(r"\s+")

def basic_clean(value):
    """Non-destructive cleaning. Never removes letters from inside words."""
    if pd.isna(value):
        return ""
    t = html.unescape(str(value))
    t = unicodedata.normalize("NFKC", t)       # also turns NBSP into a normal space and U+2026 into "..."
    t = HTML_TAG_RE.sub(" ", t)
    t = URL_RE.sub(" URL ", t)
    t = CONTROL_RE.sub(" ", t)
    t = WS_RE.sub(" ", t)
    return t.strip()

AGENCY = r"(?:Reuters|AP|AFP|UPI|Associated\s+Press)"
NAME = r"[A-Z][\w.'\-]*"

SOURCE_RULES = [  # (name, regex, replacement, scope)   scope: "body" = body only, "both" = title and body
    ("dateline_agency",
     re.compile(r"^(?:[A-Za-z][A-Za-z .,'\-]{1,50})(?:\s*/\s*[A-Za-z][A-Za-z .,'\-]{1,50}){0,3}\s*\(\s*" + AGENCY + r"\s*\)\s*(?:-+|:)?\s*", re.I), "", "body"),
    ("agency_tag",          re.compile(r"[\(\[]\s*" + AGENCY + r"\s*[\)\]]\s*-*\s*", re.I), " ", "both"),
    ("agency_prefix",       re.compile(r"^\s*" + AGENCY + r"\s*-+\s*", re.I), "", "both"),
    ("agency_photo_credit", re.compile(r"\b(?:REUTERS|Reuters)\s*/\s*" + NAME + r"(?:\s+" + NAME + r"){0,1}"), " ", "both"),
    ("stock_photo_credit",  re.compile(r"\b(?:AP\s+Photo|AFP\s+Photo|Getty\s+Images?)\b"), " ", "both"),
    ("reporting_footer",   # end-anchored credit: "(Reporting by X; Editing by Y)"; never crosses a sentence boundary
     re.compile(r"(?:\(?\s*(?:Additional\s+reporting|Reporting|Writing|Editing|Compiled)\s+by\s+[A-Z](?:(?!(?<![A-Z])\.\s+[A-Z])[^()]){0,250}\)?\s*)+$"), "", "body"),
    ("image_credit",
     re.compile(r"\b(?:Featured|Feature)\s+image\b[^.]{0,150}\.?|\b(?:Image|Photo|Screenshot|Video\s+screenshot)\s+(?:via|by|credit|courtesy\s+of|source)\b[^.]{0,120}\.?", re.I), " ", "both"),
    ("site_name_21cw",      re.compile(r"\b21st\s+Century\s+Wire\b", re.I), " ", "both"),
    ("media_tag",           re.compile(r"[\(\[]\s*(?:VIDEO|TWEETS?|IMAGES?|PHOTOS?|WATCH)\s*[\)\]]"), " ", "both"),
    ("twitter_pic",         re.compile(r"\bpic\.twitter\.com/\S+", re.I), " URL ", "both"),
    ("handle_mask",         re.compile(r"(?<![\w@])@\w{1,15}"), "@USER", "both"),
]
RULE_NAMES = ["typography"] + [r[0] for r in SOURCE_RULES] + (["residual_agency"] if MASK_RESIDUAL_AGENCY_NAMES else [])

TYPO_MAP = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u00b4": "'",
                          "\u201c": '"', "\u201d": '"', "\u201e": '"',
                          "\u2013": "-", "\u2014": "-", "\u2212": "-"})
RESIDUAL_AGENCY_RE = re.compile(r"\b(?:Reuters|Associated\s+Press|AFP|UPI)\b", re.I)

def neutralize(text, is_body):
    """Label-agnostic removal of source/editorial artifacts. Returns (text, {rule: 1})."""
    hits = {}
    t = text.translate(TYPO_MAP)
    if t != text:
        hits["typography"] = 1
    for name, rx, repl, scope in SOURCE_RULES:
        if scope == "body" and not is_body:
            continue
        t2 = rx.sub(repl, t)
        if t2 != t:
            hits[name] = 1
            t = t2
    if MASK_RESIDUAL_AGENCY_NAMES:
        t2 = RESIDUAL_AGENCY_RE.sub(" ", t)
        if t2 != t:
            hits["residual_agency"] = 1
            t = t2
    t = WS_RE.sub(" ", t).strip()
    t = re.sub(r"^[\s\-:;,.]+", "", t)      # leftovers such as a leading "- "
    return t, hits

def build_article(title, body):
    if not INCLUDE_TITLE:
        return body
    title = title.strip()
    if not title:
        return body
    sep = " " if re.search(r"[.!?]$", title) else ". "
    return (title + sep + body).strip()

CAP_RE, DIGIT_RE = re.compile(r"[A-Z]"), re.compile(r"\d")
POS_MAP = {"NOUN": "n_nouns", "ADJ": "n_adjectives", "VERB": "n_verbs", "PRON": "n_pronouns", "PROPN": "n_proper_nouns", "ADV": "n_adverbs"}

def surface_features(texts):
    return pd.DataFrame({
        "n_capitals": [len(CAP_RE.findall(t)) for t in texts],
        "n_words": [len(t.split()) for t in texts],
        "n_digits": [len(DIGIT_RE.findall(t)) for t in texts],
        "n_periods": [t.count(".") for t in texts],
        "n_exclamations": [t.count("!") for t in texts],
        "n_questions": [t.count("?") for t in texts],
    })

ABBREV = {"mr", "mrs", "ms", "dr", "prof", "sen", "rep", "gov", "gen", "col", "lt", "sgt", "capt", "st", "jr", "sr", "inc", "ltd", "co", "corp",
          "u.s", "u.k", "u.n", "d.c", "vs", "etc", "no", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
          "e.g", "i.e", "p.m", "a.m", "rev", "hon", "mt", "fig"}
STRIP_CHARS = ".!?\"')]"
CAND_RE = re.compile(r"""([.!?]+["')\]]*)\s+(?=["'(\[]?[A-Z0-9])""")
TOKEN_RE = re.compile(r"[A-Za-z]+(?:['\-][A-Za-z]+)*|\d+(?:[.,]\d+)*|[^\sA-Za-z\d]")

def split_sentences(text):
    sents, start = [], 0
    for m in CAND_RE.finditer(text):
        end = m.end(1)
        words = text[start:end].split()
        last = words[-1].lower().rstrip(STRIP_CHARS) if words else ""
        if m.group(1)[0] == "." and (last in ABBREV or (len(last) == 1 and last.isalpha())):
            continue                                   # "Sen. Smith", "U.S. Senate", "J. Smith"
        sents.append(text[start:end].strip()); start = m.end()
    tail = text[start:].strip()
    if tail:
        sents.append(tail)
    return sents

def tokenize(sentence):
    return [t.lower() for t in TOKEN_RE.findall(sentence)]


def prepare_article(headline, body, *, already_clean=False):
    if not isinstance(headline, str) or not isinstance(body, str):
        raise TypeError("Headline and body must be strings")
    if not already_clean:
        headline = neutralize(basic_clean(headline), False)[0]
        body = neutralize(basic_clean(body), True)[0]
    if not body.strip():
        raise ValueError("Article body is empty after preprocessing")
    return build_article(headline, body)


def baseline_text(article):
    return re.sub(r"\s+", " ", re.sub(r"\breuters(?:\.com)?\b", " ", article, flags=re.I)).strip()


def encode_article(article, vocab, removed_ids=()):
    """Truncate first, then remove Reuters IDs; keep sentence slots and token alignment."""
    x = np.zeros((30, 50), dtype=np.int32)
    alignment = []
    for j, sentence in enumerate(split_sentences(article)[:30]):
        tokens = tokenize(sentence)[:50]
        pairs = [(t, vocab.get(t, 1)) for t in tokens]
        pairs = [(t, i) for t, i in pairs if i != 0 and i not in removed_ids]
        x[j, :len(pairs)] = [i for t, i in pairs]
        alignment.append((j, sentence, [t for t, i in pairs]))
    return x, alignment


class ArticlePreprocessor:
    def __init__(self, root=ROOT):
        import spacy
        from nltk.sentiment.vader import SentimentIntensityAnalyzer
        folder = root / "preprocessing"
        self.vocab = json.loads((folder / "vocab.json").read_text(encoding="utf-8"))
        self.config = json.loads((folder / "training_config.json").read_text(encoding="utf-8"))
        features = json.loads((folder / "feature_names.json").read_text(encoding="utf-8"))
        self.names = features["feature_names"]
        self.log_columns = features["log1p_columns"]
        if self.names != self.config["feature_names"]:
            raise ValueError("Feature configuration mismatch")
        self.scaler = joblib.load(folder / "scaler.joblib")
        self.nlp = spacy.load("en_core_web_sm", disable=["parser", "ner", "lemmatizer"])
        self.nlp.max_length = 5_000_000
        self.sia = SentimentIntensityAnalyzer()

    def raw_features(self, article):
        row = surface_features([article]).iloc[0].to_dict()
        counts = Counter(tok.pos_ for tok in self.nlp(article))
        row.update({name: counts.get(tag, 0) for tag, name in POS_MAP.items()})
        sentiment = self.sia.polarity_scores(article)
        row["vader_compound"] = sentiment["compound"]
        return row, sentiment

    def scale(self, row):
        values = np.array([[np.log1p(max(0, row[n])) if n in self.log_columns else row[n] for n in self.names]], dtype=np.float64)
        return self.scaler.transform(values).astype(np.float32)[0]

    def prepare(self, headline, body, *, already_clean=False):
        article = prepare_article(headline, body, already_clean=already_clean)
        removed = self.config["reuters_token_ids"] if self.config["remove_reuters_from_text"] else ()
        x, alignment = encode_article(article, self.vocab, removed)
        row, sentiment = self.raw_features(article)
        return {"article": article, "baseline_text": baseline_text(article), "X": x, "features": self.scale(row), "raw_features": row, "sentiment": sentiment, "alignment": alignment}
