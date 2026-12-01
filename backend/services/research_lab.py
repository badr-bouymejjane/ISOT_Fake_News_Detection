
import random
import re

from typing import Literal


TransformationType = Literal[
    "remove_source",
    "lowercase",
    "remove_punctuation",
    "normalize_whitespace",
    "shuffle_sentences",
]


TRANSFORMATIONS = {
    "remove_source": {
        "name": "Source sensitivity",
        "description": (
            "Remove common Reuters attribution markers "
            "and leading Reuters datelines."
        ),
    },
    "lowercase": {
        "name": "Capitalization sensitivity",
        "description": (
            "Convert article text to lowercase."
        ),
    },
    "remove_punctuation": {
        "name": "Punctuation sensitivity",
        "description": (
            "Remove selected punctuation characters."
        ),
    },
    "normalize_whitespace": {
        "name": "Formatting sensitivity",
        "description": (
            "Normalize repeated whitespace."
        ),
    },
    "shuffle_sentences": {
        "name": "Sentence order sensitivity",
        "description": (
            "Reorder sentences using a fixed random seed."
        ),
    },
}


def remove_source_markers(text: str) -> str:

    # Remove common leading Reuters datelines.
    # Example: WASHINGTON (Reuters) -

    text = re.sub(
        r"^\s*[A-Z][A-Z\s.,/-]{0,80}"
        r"\(Reuters\)\s*[-–—:]\s*",
        "",
        text,
        count=1,
    )

    # Remove Reuters attribution markers.
    text = re.sub(
        r"\(Reuters\)",
        "",
        text,
        flags=re.IGNORECASE,
    )

    return text.strip()


def lowercase_text(text: str) -> str:

    return text.lower()


def remove_punctuation(text: str) -> str:

    # Retain apostrophes and hyphens to reduce
    # unnecessary changes inside words.

    return re.sub(
        r'[.,!?;:"“”()[\]…]',
        "",
        text,
    )


def normalize_whitespace(text: str) -> str:

    return re.sub(
        r"\s+",
        " ",
        text,
    ).strip()


def split_sentences(text: str) -> list[str]:

    # Lightweight sentence segmentation.
    # Abbreviations and complex quotations
    # may require a more advanced tokenizer.

    return [
        sentence.strip()
        for sentence in re.split(
            r"(?<=[.!?])\s+",
            text.strip(),
        )
        if sentence.strip()
    ]


def shuffle_sentences(
    text: str,
    seed: int = 42,
) -> str:

    sentences = split_sentences(text)

    if len(sentences) < 2:
        return text

    shuffled = sentences.copy()

    generator = random.Random(seed)

    generator.shuffle(shuffled)

    return " ".join(shuffled)


def calculate_text_statistics(text: str) -> dict:

    return {
        "characters": len(text),
        "words": len(text.split()),
        "sentences": len(
            split_sentences(text)
        ),
    }


def transform_article(
    text: str,
    transformation: TransformationType,
    seed: int = 42,
) -> dict:

    if not isinstance(text, str):
        raise ValueError(
            "Article text must be a string."
        )

    if not text.strip():
        raise ValueError(
            "Article text cannot be empty."
        )

    if len(text) > 100000:
        raise ValueError(
            "Article text is too long."
        )

    if transformation not in TRANSFORMATIONS:
        raise ValueError(
            "Unsupported transformation."
        )

    if transformation == "remove_source":

        transformed = remove_source_markers(text)

    elif transformation == "lowercase":

        transformed = lowercase_text(text)

    elif transformation == "remove_punctuation":

        transformed = remove_punctuation(text)

    elif transformation == "normalize_whitespace":

        transformed = normalize_whitespace(text)

    else:

        transformed = shuffle_sentences(
            text,
            seed,
        )

    if not transformed.strip():
        raise ValueError(
            "Transformation produced empty text."
        )

    original_stats = calculate_text_statistics(
        text
    )

    transformed_stats = calculate_text_statistics(
        transformed
    )

    return {
        "transformation": transformation,
        "name": TRANSFORMATIONS[
            transformation
        ]["name"],
        "description": TRANSFORMATIONS[
            transformation
        ]["description"],
        "originalText": text,
        "transformedText": transformed,
        "changed": text != transformed,
        "seed": (
            seed
            if transformation == "shuffle_sentences"
            else None
        ),
        "originalStatistics": original_stats,
        "transformedStatistics": transformed_stats,
        "wordDifference": (
            transformed_stats["words"]
            - original_stats["words"]
        ),
        "characterDifference": (
            transformed_stats["characters"]
            - original_stats["characters"]
        ),
    }


def get_transformations() -> list[dict]:

    return [
        {
            "id": identifier,
            **metadata,
        }
        for identifier, metadata
        in TRANSFORMATIONS.items()
    ]
