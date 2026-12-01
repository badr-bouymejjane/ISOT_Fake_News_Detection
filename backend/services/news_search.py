
import asyncio
import re

from datetime import timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit

import httpx

from defusedxml import ElementTree
from html.parser import HTMLParser


NEWS_FEEDS = (
    (
        "The Guardian",
        "https://www.theguardian.com/world/rss",
    ),
    (
        "The Guardian",
        "https://www.theguardian.com/uk/technology/rss",
    ),
    (
        "The Guardian",
        "https://www.theguardian.com/uk/business/rss",
    ),
    (
        "The Guardian",
        "https://www.theguardian.com/science/rss",
    ),
    (
        "BBC News",
        "https://feeds.bbci.co.uk/news/rss.xml",
    ),
    (
        "BBC News",
        "https://feeds.bbci.co.uk/news/world/rss.xml",
    ),
    (
        "BBC News",
        "https://feeds.bbci.co.uk/news/technology/rss.xml",
    ),
    (
        "BBC News",
        "https://feeds.bbci.co.uk/news/business/rss.xml",
    ),
)


ALLOWED_ARTICLE_HOSTS = {
    "www.theguardian.com",
    "www.bbc.com",
    "www.bbc.co.uk",
    "apnews.com",
    "www.reuters.com",
}

MAX_FEED_BYTES = 2_000_000
MAX_RESULTS = 20


SEARCH_SYNONYMS = {
    "artificial intelligence": (
        "ai",
        "machine learning",
        "generative ai",
        "chatgpt",
        "large language model",
    ),
    "ai": (
        "artificial intelligence",
        "machine learning",
        "generative ai",
        "chatgpt",
        "large language model",
    ),
    "technology": (
        "tech",
        "software",
        "computing",
        "digital",
    ),
    "climate change": (
        "global warming",
        "climate crisis",
        "greenhouse gases",
    ),
    "morocco": (
        "moroccan",
        "rabat",
        "casablanca",
        "marrakech",
        "marrakesh",
        "fes",
        "fez",
        "meknes",
    ),
    "economy": (
        "economic",
        "inflation",
        "gdp",
    ),
    "football": (
        "soccer",
    ),
    "cybersecurity": (
        "cyber security",
        "cyber attack",
        "cyberattack",
        "cyber threats",
    ),
}



class NewsSearchError(Exception):
    pass



def is_supported_article_url(url: str) -> bool:

    try:
        parsed = urlsplit(url)

        valid = (
            parsed.scheme == "https"
            and parsed.hostname in ALLOWED_ARTICLE_HOSTS
            and parsed.username is None
            and parsed.password is None
            and parsed.port in (None, 443)
            and bool(parsed.path.strip("/"))
        )

        if not valid:
            return False

        excluded_segments = {
            "video",
            "videos",
            "audio",
            "sounds",
            "podcast",
            "podcasts",
            "iplayer",
            "gallery",
            "galleries",
            "picture",
            "pictures",
            "live",
            "live-news",
        }

        path_segments = set(
            parsed.path.lower().split("/")
        )

        if path_segments & excluded_segments:
            return False

        return True

    except ValueError:
        return False


    try:
        parsed = urlsplit(url)

        return (
            parsed.scheme == "https"
            and parsed.hostname in ALLOWED_ARTICLE_HOSTS
            and parsed.username is None
            and parsed.password is None
            and parsed.port in (None, 443)
            and bool(parsed.path.strip("/"))
        )

    except ValueError:
        return False


def parse_publication_date(value):

    if not value:
        return None

    try:
        date = parsedate_to_datetime(value)

        if date.tzinfo is None:
            return None

        return date.astimezone(
            timezone.utc
        ).isoformat()

    except (ValueError, TypeError, OverflowError):
        return None


class DescriptionParser(HTMLParser):

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def clean_description(value):

    if not value:
        return ""

    parser = DescriptionParser()

    parser.feed(value)
    parser.close()

    return " ".join(
        " ".join(parser.parts).split()
    )



def parse_feed(content: bytes, publisher: str):

    if len(content) > MAX_FEED_BYTES:
        raise ValueError("RSS feed is too large.")

    root = ElementTree.fromstring(content)

    channel = root.find("channel")

    if channel is None:
        raise ValueError("Invalid RSS feed structure.")

    articles = []

    for item in channel.findall("item"):

        headline = (
            item.findtext("title") or ""
        ).strip()

        url = (
            item.findtext("link") or ""
        ).strip()

        if not headline or len(headline) > 1000:
            continue

        if not is_supported_article_url(url):
            continue

        description = clean_description(
            item.findtext("description")
        )

        articles.append({
            "headline": headline,
            "url": url,
            "publisher": publisher,
            "publishedAt": parse_publication_date(
                item.findtext("pubDate")
            ),
            "description": description,
        })

    return articles


    if len(content) > MAX_FEED_BYTES:
        raise ValueError("RSS feed is too large.")

    root = ElementTree.fromstring(content)

    channel = root.find("channel")

    if channel is None:
        raise ValueError("Invalid RSS feed structure.")

    articles = []

    for item in channel.findall("item"):

        headline = (
            item.findtext("title") or ""
        ).strip()

        url = (
            item.findtext("link") or ""
        ).strip()

        if not headline:
            continue

        if not is_supported_article_url(url):
            continue

        articles.append({
            "headline": headline,
            "url": url,
            "publisher": publisher,
            "publishedAt": parse_publication_date(
                item.findtext("pubDate")
            ),
        })

    return articles



def contains_phrase(text, phrase):

    words = re.findall(
        r"\w+",
        phrase.casefold(),
    )

    if not words:
        return False

    pattern = (
        r"(?<!\w)"
        + r"\W+".join(
            re.escape(word)
            for word in words
        )
        + r"(?!\w)"
    )

    return re.search(
        pattern,
        text.casefold(),
    ) is not None


def calculate_relevance(article, query):

    headline = article["headline"]

    description = article.get(
        "description",
        "",
    ) or ""

    normalized_query = " ".join(
        re.findall(
            r"\w+",
            query.casefold(),
        )
    )

    terms = normalized_query.split()

    synonyms = SEARCH_SYNONYMS.get(
        normalized_query,
        (),
    )

    # Highest relevance: exact headline match.
    if contains_phrase(headline, normalized_query):
        return 100

    # All search terms present in the headline.
    if all(
        contains_phrase(headline, term)
        for term in terms
    ):
        return 90

    # Related term in the headline.
    if any(
        contains_phrase(headline, synonym)
        for synonym in synonyms
    ):
        return 80

    # Exact match in the article description.
    if contains_phrase(description, normalized_query):
        return 70

    # Search terms distributed across both fields.
    combined = f"{headline} {description}"

    if all(
        contains_phrase(combined, term)
        for term in terms
    ):
        return 60

    # Related term in the description.
    if any(
        contains_phrase(description, synonym)
        for synonym in synonyms
    ):
        return 50

    return 0


def filter_articles(
    articles,
    query,
    limit=MAX_RESULTS,
):

    query = query.strip()

    if not query or len(query) > 200:
        raise ValueError("Invalid search query.")

    if not 1 <= limit <= MAX_RESULTS:
        raise ValueError("Invalid result limit.")

    terms = re.findall(
        r"\w+",
        query.casefold(),
    )

    if not terms:
        raise ValueError(
            "Enter a searchable word or phrase."
        )

    ranked = {}

    for article in articles:

        score = calculate_relevance(
            article,
            query,
        )

        if score == 0:
            continue

        url = article["url"]

        previous = ranked.get(url)

        if (
            previous is None
            or score > previous[0]
        ):
            ranked[url] = (
                score,
                article,
            )

    results = sorted(
        ranked.values(),
        key=lambda entry: (
            entry[0],
            entry[1]["publishedAt"] or "",
        ),
        reverse=True,
    )

    return [
        article
        for score, article in results[:limit]
    ]

    query = query.strip()

    if not query or len(query) > 200:
        raise ValueError("Invalid search query.")

    if not 1 <= limit <= MAX_RESULTS:
        raise ValueError("Invalid result limit.")

    terms = re.findall(
        r"\w+",
        query.casefold(),
    )

    if not terms:
        raise ValueError(
            "Enter a searchable word or phrase."
        )

    results = []
    seen_urls = set()

    for article in articles:

        searchable = article["headline"].casefold()

        if not all(
            term in searchable for term in terms
        ):
            continue

        url = article["url"]

        if url in seen_urls:
            continue

        seen_urls.add(url)
        results.append(article)

    results.sort(
        key=lambda article: (
            article["publishedAt"] or ""
        ),
        reverse=True,
    )

    return results[:limit]


async def fetch_feed(client, publisher, feed_url):

    async with client.stream(
        "GET",
        feed_url,
    ) as response:

        response.raise_for_status()

        content = bytearray()

        async for chunk in response.aiter_bytes():

            content.extend(chunk)

            if len(content) > MAX_FEED_BYTES:
                raise ValueError(
                    "RSS feed exceeds the size limit."
                )

    return parse_feed(
        bytes(content),
        publisher,
    )


async def search_news(query, transport=None):

    query = query.strip()

    # Validate the query before contacting providers.
    filter_articles([], query)

    try:

        async with asyncio.timeout(20):

            async with httpx.AsyncClient(
                timeout=8,
                follow_redirects=False,
                trust_env=False,
                transport=transport,
                headers={
                    "User-Agent": (
                        "Veriscope/1.0 Academic Research"
                    ),
                    "Accept": (
                        "application/rss+xml, "
                        "application/xml, text/xml"
                    ),
                },
            ) as client:

                responses = await asyncio.gather(
                    *(
                        fetch_feed(
                            client,
                            publisher,
                            url,
                        )
                        for publisher, url in NEWS_FEEDS
                    ),
                    return_exceptions=True,
                )

    except TimeoutError as error:

        raise NewsSearchError(
            "News discovery timed out."
        ) from error

    articles = []
    successful_feeds = 0

    for response in responses:

        if isinstance(response, BaseException):
            continue

        successful_feeds += 1
        articles.extend(response)

    if successful_feeds == 0:

        raise NewsSearchError(
            "News providers are unavailable. "
            "Try again or enter an article URL manually."
        )

    return filter_articles(
        articles,
        query,
    )
