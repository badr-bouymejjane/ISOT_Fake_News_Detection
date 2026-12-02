
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import app

@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):

    test_path = tmp_path / "api_test.db"

    monkeypatch.setattr(
        "backend.database.DATABASE_PATH",
        test_path,
    )

    from backend.database import init_db

    init_db()

    return test_path

client = TestClient(app)

ARTICLE_URL = "https://www.theguardian.com/world/example"


# ==========================================
# General API tests
# ==========================================

def test_root_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["message"] == (
        "Welcome to Veriscope API"
    )


def test_health_endpoint():
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "online"
    assert response.json()["service"] == "Veriscope"


def test_model_not_loaded():
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["model_loaded"] is False


# ==========================================
# Research metrics tests
# ==========================================


def test_model_metrics():
    response = client.get("/api/v1/model/metrics")

    assert response.status_code == 200

    data = response.json()

    assert data["dataset"] == "ISOT"

    assert data["totalArticles"] == 37719
    assert data["trainingArticles"] == 26393
    assert data["validationArticles"] == 5680
    assert data["testArticles"] == 5646

    assert (
        data["trainingArticles"]
        + data["validationArticles"]
        + data["testArticles"]
        == data["totalArticles"]
    )

    assert len(data["models"]) == 3

    models = {
        model["id"]: model
        for model in data["models"]
    }

    assert set(models) == {
        "tfidf-lr",
        "ehcan-text",
        "ehcan-full",
    }

    assert models["tfidf-lr"]["accuracy"] == 98.44
    assert models["ehcan-text"]["accuracy"] == 99.70
    assert models["ehcan-full"]["accuracy"] == 99.82

    assert models["tfidf-lr"]["rocAuc"] == (
        0.9982836260128776
    )

    assert models["ehcan-text"]["rocAuc"] == (
        0.9999002978380106
    )

    assert models["ehcan-full"]["rocAuc"] == (
        0.9999865541613603
    )

    assert all(
        0 <= model["rocAuc"] < 1
        for model in data["models"]
    )

    assert all(
        model.get("aucRounded") is not True
        for model in data["models"]
    )



def test_dataset_split_consistency():
    data = client.get(
        "/api/v1/model/metrics"
    ).json()

    total = (
        data["trainingArticles"]
        + data["validationArticles"]
        + data["testArticles"]
    )

    assert total == data["totalArticles"]


def test_three_models_available():
    data = client.get(
        "/api/v1/model/metrics"
    ).json()

    assert len(data["models"]) == 3

    model_ids = {
        model["id"] for model in data["models"]
    }

    assert model_ids == {
        "tfidf-lr",
        "ehcan-text",
        "ehcan-full",
    }


def test_model_accuracy_ranges():
    data = client.get(
        "/api/v1/model/metrics"
    ).json()

    for model in data["models"]:
        assert 0 <= model["accuracy"] <= 100
        assert 0 <= model["rocAuc"] <= 1


# ==========================================
# History and demo endpoints
# ==========================================

def test_empty_analysis_history():
    response = client.get("/api/v1/analyses")

    assert response.status_code == 200
    assert response.json() == []


def test_empty_demo_library(tmp_path, monkeypatch):

    monkeypatch.setattr(
        "backend.services.benchmark_library.BENCHMARK_PATH",
        tmp_path / "missing_library.json",
    )

    response = client.get("/api/v1/demo/articles")

    assert response.status_code == 200
    assert response.json() == []


# ==========================================
# Article extraction API tests
# ==========================================

def test_successful_article_extraction(monkeypatch):

    mock_article = {
        "headline": "Synthetic test article",
        "body": "This is synthetic content for API testing.",
        "url": ARTICLE_URL,
        "publisher": "Test publisher",
        "publishedAt": None,
        "provenance": "extracted",
    }

    mocked_extractor = AsyncMock(
        return_value=mock_article
    )

    monkeypatch.setattr(
        "backend.main.extract_article",
        mocked_extractor,
    )

    response = client.post(
        "/api/v1/articles/extract",
        json={"url": ARTICLE_URL},
    )

    assert response.status_code == 200
    assert response.json() == mock_article

    mocked_extractor.assert_awaited_once_with(
        ARTICLE_URL
    )


def test_missing_article_url():
    response = client.post(
        "/api/v1/articles/extract",
        json={},
    )

    assert response.status_code == 422


def test_invalid_article_url():
    response = client.post(
        "/api/v1/articles/extract",
        json={"url": "not-a-valid-url"},
    )

    assert response.status_code == 422


def test_unsupported_website(monkeypatch):

    monkeypatch.setattr(
        "backend.main.extract_article",
        AsyncMock(
            side_effect=ValueError(
                "This website is not supported yet."
            )
        ),
    )

    response = client.post(
        "/api/v1/articles/extract",
        json={"url": "https://example.com/article"},
    )

    assert response.status_code == 422
    assert "not supported" in response.json()["detail"]


def test_extraction_timeout(monkeypatch):

    monkeypatch.setattr(
        "backend.main.extract_article",
        AsyncMock(
            side_effect=httpx.ReadTimeout(
                "Request timed out"
            )
        ),
    )

    response = client.post(
        "/api/v1/articles/extract",
        json={"url": ARTICLE_URL},
    )

    assert response.status_code == 504


def test_extraction_network_failure(monkeypatch):

    monkeypatch.setattr(
        "backend.main.extract_article",
        AsyncMock(
            side_effect=httpx.ConnectError(
                "Connection failed"
            )
        ),
    )

    response = client.post(
        "/api/v1/articles/extract",
        json={"url": ARTICLE_URL},
    )

    assert response.status_code == 502


# ==========================================
# Inference availability
# ==========================================



def test_analysis_unavailable(monkeypatch):
    from backend.services.ml_bridge import ModelUnavailable

    def unavailable(*args, **kwargs):
        raise ModelUnavailable("ML worker unavailable.")

    monkeypatch.setattr(
        "backend.services.inference.bridge.predict",
        unavailable,
    )

    response = client.post(
        "/api/v1/articles/analyze",
        json={
            "article": {
                "headline": "Synthetic test article",
                "body": "Synthetic content for testing.",
                "provenance": "manual",
            },
            "models": ["ehcan-full"],
            "includeAttention": True,
            "englishConfirmed": True,
        },
    )

    assert response.status_code == 503
    assert "unavailable" in response.json()["detail"]

    response = client.post(
        "/api/v1/articles/analyze",
        json={
            "headline": "Synthetic test article",
            "body": "Synthetic content for testing.",
        },
    )

    assert response.status_code == 422


# ==========================================
# HTTP and CORS tests
# ==========================================

def test_unknown_endpoint():

    response = client.get("/api/unknown")

    assert response.status_code == 404


def test_frontend_cors_allowed():

    origin = "http://127.0.0.1:8443"

    response = client.options(
        "/api/v1/articles/extract",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200

    assert (
        response.headers["access-control-allow-origin"]
        == origin
    )


def test_unknown_origin_not_allowed():

    response = client.options(
        "/api/v1/articles/extract",
        headers={
            "Origin": "https://untrusted.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )

    assert "access-control-allow-origin" not in (
        response.headers
    )


def test_missing_investigation():

    response = client.get(
        "/api/v1/analyses/unknown"
    )

    assert response.status_code == 404

    assert response.json()["detail"] == (
        "Investigation not found."
    )


def test_history_returns_saved_report():

    from backend.services.analysis_repository import (
        save_analysis,
    )

    report = {
        "id": "test-history-001",
        "article": {
            "headline": "Synthetic API test",
            "body": "Fictional content for testing.",
            "provenance": "synthetic",
        },
        "createdAt": "2026-12-01T12:00:00Z",
        "status": "completed",
        "primaryModel": "ehcan-full",
        "predictions": [
            {
                "modelId": "ehcan-full",
                "label": 1,
                "rawScore": 0.8,
                "scoreType": "test-fixture-only",
            }
        ],
        "isDemo": False,
    }

    save_analysis(report)

    response = client.get(
        "/api/v1/analyses"
    )

    assert response.status_code == 200

    assert len(response.json()) == 1

    assert response.json()[0]["id"] == (
        "test-history-001"
    )

    detail = client.get(
        "/api/v1/analyses/test-history-001"
    )

    assert detail.status_code == 200

    assert detail.json()["predictions"][0]["label"] == 1


def test_benchmark_statistics_empty(
    tmp_path,
    monkeypatch,
):

    monkeypatch.setattr(
        "backend.services.benchmark_library.BENCHMARK_PATH",
        tmp_path / "missing_library.json",
    )

    response = client.get(
        "/api/v1/benchmark/statistics"
    )

    assert response.status_code == 200

    assert response.json() == {
        "dataset": "ISOT",
        "total": 0,
        "fake": 0,
        "real": 0,
    }


def test_benchmark_invalid_label():

    response = client.get(
        "/api/v1/demo/articles?label=2"
    )

    assert response.status_code == 422


def test_benchmark_invalid_file(
    tmp_path,
    monkeypatch,
):

    path = tmp_path / "invalid.json"

    path.write_text(
        "invalid JSON",
        encoding="utf-8",
    )

    monkeypatch.setattr(
        "backend.services.benchmark_library.BENCHMARK_PATH",
        path,
    )

    response = client.get(
        "/api/v1/demo/articles"
    )

    assert response.status_code == 500


def test_benchmark_api_returns_article(
    tmp_path,
    monkeypatch,
):

    import json

    path = tmp_path / "test_library.json"

    path.write_text(
        json.dumps([
            {
                "id": "test-api-article",
                "headline": "Synthetic API fixture",
                "body": "Fictional testing content.",
                "provenance": "benchmark",
                "datasetId": "fixture-api-001",
                "datasetLabel": 0,
            }
        ]),
        encoding="utf-8",
    )

    monkeypatch.setattr(
        "backend.services.benchmark_library.BENCHMARK_PATH",
        path,
    )

    response = client.get(
        "/api/v1/demo/articles?label=0"
    )

    assert response.status_code == 200

    articles = response.json()

    assert len(articles) == 1
    assert articles[0]["datasetLabel"] == 0
    assert articles[0]["provenance"] == "benchmark"

    response = client.get(
        "/api/v1/demo/articles?label=1"
    )

    assert response.json() == []



def test_research_transformations_endpoint():

    response = client.get(
        "/api/v1/research/transformations"
    )

    assert response.status_code == 200

    assert len(response.json()) == 5


def test_research_remove_source():

    response = client.post(
        "/api/v1/research/transform",
        json={
            "text": (
                "WASHINGTON (Reuters) - "
                "The government announced a policy."
            ),
            "transformation": "remove_source",
        },
    )

    assert response.status_code == 200

    result = response.json()

    assert result["transformedText"] == (
        "The government announced a policy."
    )

    assert result["changed"] is True


def test_research_invalid_transformation():

    response = client.post(
        "/api/v1/research/transform",
        json={
            "text": "Test article.",
            "transformation": "unknown",
        },
    )

    assert response.status_code == 422


def test_research_missing_text():

    response = client.post(
        "/api/v1/research/transform",
        json={
            "transformation": "lowercase",
        },
    )

    assert response.status_code == 422


def test_research_whitespace_only():

    response = client.post(
        "/api/v1/research/transform",
        json={
            "text": "   ",
            "transformation": "lowercase",
        },
    )

    assert response.status_code == 422


def test_pdf_report_not_found():

    response = client.get(
        "/api/v1/analyses/unknown/pdf"
    )

    assert response.status_code == 404


def test_download_analysis_pdf():

    from backend.services.analysis_repository import (
        save_analysis,
    )

    report = {
        "id": "test-api-pdf",
        "article": {
            "headline": "Synthetic API PDF test",
            "body": "Fictional content for PDF testing.",
            "provenance": "synthetic",
        },
        "createdAt": "2026-12-01T12:00:00Z",
        "status": "completed",
        "primaryModel": "ehcan-full",
        "predictions": [
            {
                "modelId": "ehcan-full",
                "label": 0,
                "rawScore": 0.25,
                "scoreType": "test-fixture-only",
            }
        ],
        "isDemo": False,
    }

    save_analysis(report)

    response = client.get(
        "/api/v1/analyses/test-api-pdf/pdf"
    )

    assert response.status_code == 200

    assert response.headers[
        "content-type"
    ].startswith("application/pdf")

    assert "attachment" in response.headers[
        "content-disposition"
    ]

    assert response.content.startswith(
        b"%PDF-"
    )


def test_news_search_endpoint(monkeypatch):

    async def fake_search(query):

        assert query == "technology"

        return [
            {
                "headline": "Synthetic news test fixture",
                "url": (
                    "https://www.theguardian.com/"
                    "technology/test-fixture"
                ),
                "publisher": "Test publisher",
                "publishedAt": None,
            }
        ]

    monkeypatch.setattr(
        "backend.main.search_news",
        fake_search,
    )

    response = client.get(
        "/api/v1/news/search?q=technology"
    )

    assert response.status_code == 200

    assert len(response.json()) == 1


def test_news_search_missing_query():

    response = client.get(
        "/api/v1/news/search"
    )

    assert response.status_code == 422


def test_news_search_no_results(monkeypatch):

    async def fake_search(query):
        return []

    monkeypatch.setattr(
        "backend.main.search_news",
        fake_search,
    )

    response = client.get(
        "/api/v1/news/search?q=technology"
    )

    assert response.status_code == 200

    assert response.json() == []


def test_news_search_provider_failure(monkeypatch):

    from backend.services.news_search import (
        NewsSearchError,
    )

    async def fake_search(query):

        raise NewsSearchError(
            "News providers are unavailable."
        )

    monkeypatch.setattr(
        "backend.main.search_news",
        fake_search,
    )

    response = client.get(
        "/api/v1/news/search?q=technology"
    )

    assert response.status_code == 502
