
from types import SimpleNamespace
from unittest.mock import AsyncMock
from urllib.parse import urlsplit

import httpx
import pytest

import backend.services.article_extractor as extractor


ARTICLE_URL = (
    "https://www.theguardian.com/world/example"
)

TEST_HEADLINE = "Synthetic article for automated testing"

TEST_BODY = (
    "This is an English article created exclusively "
    "for automated software testing. It contains "
    "fictional information and is not intended "
    "to represent a real news event. "
) * 15


def mock_http_response(
    monkeypatch,
    status_code=200,
    content_type="text/html",
    content=b"<html><body>Test article</body></html>",
    headers=None,
):
    original_client = httpx.AsyncClient

    response_headers = {
        "content-type": content_type,
    }

    if headers:
        response_headers.update(headers)

    def handler(request):

        return httpx.Response(
            status_code=status_code,
            headers=response_headers,
            content=content,
        )

    transport = httpx.MockTransport(handler)

    def create_client(*args, **kwargs):
        kwargs["transport"] = transport

        return original_client(*args, **kwargs)

    monkeypatch.setattr(
        extractor.httpx,
        "AsyncClient",
        create_client,
    )


@pytest.fixture
def mock_valid_url(monkeypatch):

    monkeypatch.setattr(
        extractor,
        "validate_url",
        AsyncMock(
            return_value=urlsplit(ARTICLE_URL)
        ),
    )


@pytest.fixture
def mock_document(monkeypatch):

    data = {
        "title": TEST_HEADLINE,
        "text": TEST_BODY,
        "sitename": "Test publisher",
        "date": "2026-01-01",
    }

    document = SimpleNamespace(
        as_dict=lambda: data
    )

    monkeypatch.setattr(
        extractor.trafilatura,
        "bare_extraction",
        lambda *args, **kwargs: document,
    )

    monkeypatch.setattr(
        extractor,
        "detect",
        lambda text: "en",
    )

    return data


# ==========================================
# Successful extraction
# ==========================================

@pytest.mark.asyncio
async def test_extract_valid_article(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_http_response(monkeypatch)

    result = await extractor.extract_article(
        ARTICLE_URL
    )

    assert result["headline"] == TEST_HEADLINE
    assert result["body"] == TEST_BODY.strip()
    assert result["publisher"] == "Test publisher"
    assert result["publishedAt"] == "2026-01-01"
    assert result["url"] == ARTICLE_URL
    assert result["provenance"] == "extracted"


@pytest.mark.asyncio
async def test_missing_publisher_fallback(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_document["sitename"] = None

    mock_http_response(monkeypatch)

    result = await extractor.extract_article(
        ARTICLE_URL
    )

    assert result["publisher"] == (
        "www.theguardian.com"
    )


@pytest.mark.asyncio
async def test_missing_publication_date(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_document["date"] = None

    mock_http_response(monkeypatch)

    result = await extractor.extract_article(
        ARTICLE_URL
    )

    assert result["publishedAt"] is None


# ==========================================
# Invalid article content
# ==========================================

@pytest.mark.asyncio
async def test_missing_headline(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_document["title"] = None

    mock_http_response(monkeypatch)

    with pytest.raises(
        ValueError,
        match="headline",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_insufficient_article_content(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_document["text"] = "Too short."

    mock_http_response(monkeypatch)

    with pytest.raises(
        ValueError,
        match="Not enough",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_non_english_article(
    monkeypatch,
    mock_valid_url,
    mock_document,
):

    mock_http_response(monkeypatch)

    monkeypatch.setattr(
        extractor,
        "detect",
        lambda text: "fr",
    )

    with pytest.raises(
        ValueError,
        match="English articles only",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_extraction_returns_no_document(
    monkeypatch,
    mock_valid_url,
):

    mock_http_response(monkeypatch)

    monkeypatch.setattr(
        extractor.trafilatura,
        "bare_extraction",
        lambda *args, **kwargs: None,
    )

    with pytest.raises(
        ValueError,
        match="Could not extract",
    ):
        await extractor.extract_article(ARTICLE_URL)


# ==========================================
# HTTP response validation
# ==========================================

@pytest.mark.asyncio
async def test_reject_redirect(
    monkeypatch,
    mock_valid_url,
):

    mock_http_response(
        monkeypatch,
        status_code=302,
        headers={
            "location": "https://example.com/article"
        },
    )

    with pytest.raises(
        ValueError,
        match="redirects",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_reject_non_html_content(
    monkeypatch,
    mock_valid_url,
):

    mock_http_response(
        monkeypatch,
        content_type="application/pdf",
    )

    with pytest.raises(
        ValueError,
        match="HTML article",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_reject_oversized_download(
    monkeypatch,
    mock_valid_url,
):

    monkeypatch.setattr(
        extractor,
        "MAX_DOWNLOAD_SIZE",
        100,
    )

    mock_http_response(
        monkeypatch,
        content=b"x" * 101,
    )

    with pytest.raises(
        ValueError,
        match="too large",
    ):
        await extractor.extract_article(ARTICLE_URL)


@pytest.mark.asyncio
async def test_article_not_found(
    monkeypatch,
    mock_valid_url,
):

    mock_http_response(
        monkeypatch,
        status_code=404,
    )

    with pytest.raises(httpx.HTTPStatusError):
        await extractor.extract_article(ARTICLE_URL)
