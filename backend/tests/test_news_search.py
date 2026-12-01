
import httpx
import pytest

from backend.services.news_search import (
    NewsSearchError,
    MAX_FEED_BYTES,
    is_supported_article_url,
    parse_publication_date,
    parse_feed,
    filter_articles,
    search_news,
)


# Fictional RSS content for isolated software tests.
# These are not retrieved news articles.

SAMPLE_RSS = b"""<?xml version="1.0"?>
<rss version="2.0">
    <channel>
        <title>Test news feed</title>
        <item>
            <title>Artificial intelligence research</title>
            <link>https://www.theguardian.com/technology/test-ai</link>
            <pubDate>Tue, 01 Dec 2026 12:00:00 GMT</pubDate>
        </item>
        <item>
            <title>Government policy research</title>
            <link>https://www.bbc.com/news/test-policy</link>
            <pubDate>Tue, 01 Dec 2026 13:00:00 GMT</pubDate>
        </item>
    </channel>
</rss>
"""


@pytest.fixture
def articles():

    return parse_feed(
        SAMPLE_RSS,
        "Test publisher",
    )


def test_parse_feed():

    result = parse_feed(
        SAMPLE_RSS,
        "Test publisher",
    )

    assert len(result) == 2

    assert result[0]["publisher"] == (
        "Test publisher"
    )


def test_publication_date():

    result = parse_publication_date(
        "Tue, 01 Dec 2026 12:00:00 GMT"
    )

    assert result == (
        "2026-12-01T12:00:00+00:00"
    )


def test_invalid_publication_date():

    assert parse_publication_date(
        "invalid"
    ) is None


def test_missing_publication_date():

    assert parse_publication_date(
        None
    ) is None


@pytest.mark.parametrize(
    "url",
    [
        "http://www.theguardian.com/test",
        "https://localhost/test",
        "https://127.0.0.1/test",
        "https://unknown.example/test",
        "https://www.theguardian.com.evil.com/test",
        "https://user@www.theguardian.com/test",
        "https://www.theguardian.com:8080/test",
    ],
)
def test_reject_unsafe_url(url):

    assert is_supported_article_url(
        url
    ) is False


def test_accept_supported_url():

    assert is_supported_article_url(
        "https://www.theguardian.com/test"
    ) is True


def test_filter_articles(articles):

    result = filter_articles(
        articles,
        "artificial intelligence",
    )

    assert len(result) == 1

    assert "intelligence" in (
        result[0]["headline"]
    )


def test_case_insensitive_search(articles):

    result = filter_articles(
        articles,
        "GOVERNMENT",
    )

    assert len(result) == 1


def test_no_matching_articles(articles):

    assert filter_articles(
        articles,
        "unmatched",
    ) == []


def test_duplicate_urls_removed(articles):

    result = filter_articles(
        articles + articles,
        "research",
    )

    assert len(result) == 2


def test_sort_by_date(articles):

    result = filter_articles(
        articles,
        "research",
    )

    assert result[0]["headline"] == (
        "Government policy research"
    )


def test_result_limit(articles):

    result = filter_articles(
        articles,
        "research",
        limit=1,
    )

    assert len(result) == 1


@pytest.mark.parametrize(
    "query",
    ["", "   ", "!!!", "a" * 201],
)
def test_invalid_query(articles, query):

    with pytest.raises(ValueError):

        filter_articles(
            articles,
            query,
        )


def test_reject_oversized_feed():

    with pytest.raises(ValueError):

        parse_feed(
            b"a" * (MAX_FEED_BYTES + 1),
            "Test",
        )


def test_reject_invalid_feed_structure():

    with pytest.raises(ValueError):

        parse_feed(
            b"<invalid></invalid>",
            "Test",
        )


@pytest.mark.asyncio
async def test_search_news():

    def handler(request):

        return httpx.Response(
            200,
            content=SAMPLE_RSS,
        )

    transport = httpx.MockTransport(
        handler
    )

    results = await search_news(
        "research",
        transport=transport,
    )

    assert len(results) == 2


@pytest.mark.asyncio
async def test_providers_unavailable():

    def handler(request):

        return httpx.Response(503)

    transport = httpx.MockTransport(
        handler
    )

    with pytest.raises(NewsSearchError):

        await search_news(
            "research",
            transport=transport,
        )


@pytest.mark.asyncio
async def test_partial_provider_failure():

    def handler(request):

        if request.url.host == (
            "feeds.bbci.co.uk"
        ):
            return httpx.Response(503)

        return httpx.Response(
            200,
            content=SAMPLE_RSS,
        )

    transport = httpx.MockTransport(
        handler
    )

    results = await search_news(
        "research",
        transport=transport,
    )

    assert len(results) == 2


def make_article(
    headline,
    identifier,
    description="",
    published_at=None,
):

    return {
        "headline": headline,
        "url": (
            "https://www.theguardian.com/"
            f"technology/{identifier}"
        ),
        "publisher": "Test publisher",
        "publishedAt": published_at,
        "description": description,
    }


def test_ai_does_not_match_airport():

    articles = [
        make_article(
            "Flights resume at airport",
            "airport-test",
        )
    ]

    assert filter_articles(
        articles,
        "AI",
    ) == []


def test_ai_does_not_match_spain():

    articles = [
        make_article(
            "Spain announces policy",
            "spain-test",
        )
    ]

    assert filter_articles(
        articles,
        "AI",
    ) == []


def test_ai_does_not_match_rain():

    articles = [
        make_article(
            "Heavy rain expected",
            "rain-test",
        )
    ]

    assert filter_articles(
        articles,
        "AI",
    ) == []


def test_artificial_intelligence_matches_ai():

    articles = [
        make_article(
            "AI companies announce research",
            "ai-test",
        )
    ]

    assert len(
        filter_articles(
            articles,
            "artificial intelligence",
        )
    ) == 1


def test_ai_matches_artificial_intelligence():

    articles = [
        make_article(
            "Artificial intelligence research",
            "ai-full-test",
        )
    ]

    assert len(
        filter_articles(
            articles,
            "AI",
        )
    ) == 1


def test_search_description():

    articles = [
        make_article(
            "New research announced",
            "description-test",
            description=(
                "Researchers investigate "
                "artificial intelligence."
            ),
        )
    ]

    assert len(
        filter_articles(
            articles,
            "artificial intelligence",
        )
    ) == 1


def test_exact_match_ranked_first():

    articles = [
        make_article(
            "AI research",
            "related-test",
            published_at=(
                "2026-12-01T15:00:00+00:00"
            ),
        ),
        make_article(
            "Artificial intelligence research",
            "exact-test",
            published_at=(
                "2026-12-01T12:00:00+00:00"
            ),
        ),
    ]

    result = filter_articles(
        articles,
        "artificial intelligence",
    )

    assert result[0]["headline"] == (
        "Artificial intelligence research"
    )


@pytest.mark.parametrize(
    "url",
    [
        "https://www.bbc.co.uk/news/videos/example",
        "https://www.bbc.co.uk/sounds/play/example",
        "https://www.theguardian.com/science/video/example",
        "https://www.theguardian.com/world/live/example",
    ],
)
def test_reject_multimedia_urls(url):

    assert is_supported_article_url(
        url
    ) is False


def test_clean_html_description():

    from backend.services.news_search import (
        clean_description,
    )

    result = clean_description(
        "<p>Artificial <b>intelligence</b></p>"
    )

    assert result == "Artificial intelligence"
