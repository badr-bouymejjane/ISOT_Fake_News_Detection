
import json

import pytest

from backend.services.benchmark_library import (
    BenchmarkLibraryError,
    load_benchmark_articles,
    filter_benchmark_articles,
    get_benchmark_article,
    benchmark_statistics,
)


@pytest.fixture
def sample_articles():

    # Synthetic test fixtures only.
    # Never copy these into the live library.

    return [
        {
            "id": "test-article-001",
            "headline": "Synthetic test article A",
            "body": "Fictional content for software testing.",
            "url": None,
            "publisher": None,
            "publishedAt": None,
            "provenance": "benchmark",
            "datasetId": "fixture-001",
            "datasetLabel": 0,
        },
        {
            "id": "test-article-002",
            "headline": "Synthetic test article B",
            "body": "Another fictional software test record.",
            "url": None,
            "publisher": None,
            "publishedAt": None,
            "provenance": "benchmark",
            "datasetId": "fixture-002",
            "datasetLabel": 1,
        },
    ]


def write_library(tmp_path, records):

    path = tmp_path / "benchmark_articles.json"

    path.write_text(
        json.dumps(records),
        encoding="utf-8",
    )

    return path


@pytest.fixture
def library_path(tmp_path, sample_articles):

    return write_library(
        tmp_path,
        sample_articles,
    )


def test_missing_library(tmp_path):

    path = tmp_path / "missing.json"

    assert load_benchmark_articles(path) == []


def test_empty_library(tmp_path):

    path = write_library(tmp_path, [])

    assert load_benchmark_articles(path) == []


def test_load_articles(library_path):

    articles = load_benchmark_articles(
        library_path
    )

    assert len(articles) == 2


def test_fake_label_preserved(library_path):

    articles = load_benchmark_articles(
        library_path
    )

    assert articles[0]["datasetLabel"] == 0


def test_real_label_preserved(library_path):

    articles = load_benchmark_articles(
        library_path
    )

    assert articles[1]["datasetLabel"] == 1


def test_filter_fake_articles(library_path):

    articles = filter_benchmark_articles(
        label=0,
        file_path=library_path,
    )

    assert len(articles) == 1
    assert articles[0]["datasetLabel"] == 0


def test_filter_real_articles(library_path):

    articles = filter_benchmark_articles(
        label=1,
        file_path=library_path,
    )

    assert len(articles) == 1
    assert articles[0]["datasetLabel"] == 1


def test_filter_without_label(library_path):

    articles = filter_benchmark_articles(
        file_path=library_path
    )

    assert len(articles) == 2


def test_invalid_filter_label(library_path):

    with pytest.raises(ValueError):

        filter_benchmark_articles(
            label=2,
            file_path=library_path,
        )


def test_get_article(library_path):

    article = get_benchmark_article(
        "fixture-001",
        library_path,
    )

    assert article["datasetLabel"] == 0


def test_unknown_article(library_path):

    assert get_benchmark_article(
        "unknown",
        library_path,
    ) is None


def test_library_statistics(library_path):

    result = benchmark_statistics(
        library_path
    )

    assert result == {
        "dataset": "ISOT",
        "total": 2,
        "fake": 1,
        "real": 1,
    }


def test_reject_invalid_json(tmp_path):

    path = tmp_path / "invalid.json"

    path.write_text(
        "invalid JSON",
        encoding="utf-8",
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


def test_reject_non_array(tmp_path):

    path = write_library(
        tmp_path,
        {"articles": []},
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


@pytest.mark.parametrize(
    "label",
    [-1, 2, "Fake", "1", True],
)
def test_reject_invalid_dataset_label(
    tmp_path,
    sample_articles,
    label,
):

    sample_articles[0]["datasetLabel"] = label

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


def test_reject_missing_dataset_id(
    tmp_path,
    sample_articles,
):

    del sample_articles[0]["datasetId"]

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


def test_reject_synthetic_provenance(
    tmp_path,
    sample_articles,
):

    sample_articles[0]["provenance"] = "synthetic"

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


def test_reject_duplicate_article_id(
    tmp_path,
    sample_articles,
):

    sample_articles[1]["id"] = (
        sample_articles[0]["id"]
    )

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(
        BenchmarkLibraryError,
        match="Duplicate article ID",
    ):

        load_benchmark_articles(path)


def test_reject_duplicate_dataset_id(
    tmp_path,
    sample_articles,
):

    sample_articles[1]["datasetId"] = (
        sample_articles[0]["datasetId"]
    )

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(
        BenchmarkLibraryError,
        match="Duplicate dataset ID",
    ):

        load_benchmark_articles(path)


def test_reject_empty_headline(
    tmp_path,
    sample_articles,
):

    sample_articles[0]["headline"] = "   "

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)


def test_reject_demo_identifier(
    tmp_path,
    sample_articles,
):

    sample_articles[0]["id"] = "demo-test"

    path = write_library(
        tmp_path,
        sample_articles,
    )

    with pytest.raises(BenchmarkLibraryError):

        load_benchmark_articles(path)
