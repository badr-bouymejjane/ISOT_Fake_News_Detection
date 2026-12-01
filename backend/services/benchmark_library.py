
import json

from pathlib import Path

from pydantic import ValidationError

from backend.schemas import BenchmarkArticle


BENCHMARK_PATH = (
    Path(__file__).resolve().parent.parent
    / "storage"
    / "benchmark_articles.json"
)


class BenchmarkLibraryError(Exception):
    pass


def load_benchmark_articles(file_path=None):

    path = Path(file_path or BENCHMARK_PATH)

    # No final dataset supplied yet.
    if not path.exists():
        return []

    try:
        with path.open(
            "r",
            encoding="utf-8",
        ) as file:
            records = json.load(file)

    except (OSError, ValueError) as error:
        raise BenchmarkLibraryError(
            "Could not read the benchmark library."
        ) from error

    if not isinstance(records, list):
        raise BenchmarkLibraryError(
            "Benchmark data must be a JSON array."
        )

    articles = []
    seen_ids = set()
    seen_dataset_ids = set()

    for index, record in enumerate(records):

        try:
            article = BenchmarkArticle.model_validate(
                record
            )

        except ValidationError as error:
            raise BenchmarkLibraryError(
                f"Invalid benchmark record at index {index}."
            ) from error

        if article.id in seen_ids:
            raise BenchmarkLibraryError(
                f"Duplicate article ID: {article.id}"
            )

        if article.datasetId in seen_dataset_ids:
            raise BenchmarkLibraryError(
                f"Duplicate dataset ID: {article.datasetId}"
            )

        seen_ids.add(article.id)
        seen_dataset_ids.add(article.datasetId)

        articles.append(
            article.model_dump(mode="json")
        )

    return articles


def filter_benchmark_articles(
    label=None,
    file_path=None,
):

    articles = load_benchmark_articles(
        file_path
    )

    if label is None:
        return articles

    if type(label) is not int or label not in (0, 1):
        raise ValueError(
            "Label must be 0 (Fake) or 1 (Real)."
        )

    return [
        article
        for article in articles
        if article["datasetLabel"] == label
    ]


def get_benchmark_article(
    dataset_id,
    file_path=None,
):

    articles = load_benchmark_articles(
        file_path
    )

    for article in articles:

        if article["datasetId"] == dataset_id:
            return article

    return None


def benchmark_statistics(file_path=None):

    articles = load_benchmark_articles(
        file_path
    )

    return {
        "dataset": "ISOT",
        "total": len(articles),
        "fake": sum(
            article["datasetLabel"] == 0
            for article in articles
        ),
        "real": sum(
            article["datasetLabel"] == 1
            for article in articles
        ),
    }
