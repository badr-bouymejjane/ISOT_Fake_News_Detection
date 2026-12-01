
import asyncio
import ipaddress
import socket

from urllib.parse import urlsplit

import httpx
import trafilatura

from langdetect import detect, LangDetectException


# Approved websites for the local demonstration.
ALLOWED_HOSTS = {
    "www.theguardian.com",
    "www.bbc.com",
    "www.bbc.co.uk",
    "apnews.com",
    "www.reuters.com",
}

MAX_DOWNLOAD_SIZE = 5_000_000
MAX_ARTICLE_LENGTH = 100_000
MIN_ARTICLE_WORDS = 100


async def validate_url(url: str):
    parsed = urlsplit(url)

    if parsed.scheme != "https":
        raise ValueError(
            "Please provide an HTTPS article URL."
        )

    if parsed.username or parsed.password:
        raise ValueError(
            "URLs containing credentials are not allowed."
        )

    if parsed.hostname not in ALLOWED_HOSTS:
        raise ValueError(
            "This website is not supported yet. "
            "Please paste the article text manually."
        )

    if parsed.port not in (None, 443):
        raise ValueError("Unsupported network port.")

    try:
        addresses = await asyncio.get_running_loop().getaddrinfo(
            parsed.hostname,
            443,
            type=socket.SOCK_STREAM,
        )

        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])

            if not ip.is_global:
                raise ValueError(
                    "Private network addresses are not allowed."
                )

    except socket.gaierror:
        raise ValueError(
            "Could not resolve the article website."
        )

    return parsed


async def extract_article(url: str) -> dict:

    async with asyncio.timeout(22):

        parsed = await validate_url(url)

        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=False,
            trust_env=False,
            headers={
                "User-Agent": "VeriscopeResearch/1.0",
                "Accept": "text/html",
            },
        ) as client:

            async with client.stream("GET", url) as response:

                if response.is_redirect:
                    raise ValueError(
                        "This link redirects to another page. "
                        "Open the final article URL and try again."
                    )

                response.raise_for_status()

                content_type = response.headers.get(
                    "content-type", ""
                )

                if "text/html" not in content_type.lower():
                    raise ValueError(
                        "The URL does not contain an HTML article."
                    )

                chunks = []
                total_size = 0

                async for chunk in response.aiter_bytes():

                    total_size += len(chunk)

                    if total_size > MAX_DOWNLOAD_SIZE:
                        raise ValueError(
                            "The downloaded page is too large."
                        )

                    chunks.append(chunk)

                html = b"".join(chunks)

        document = await asyncio.to_thread(
            trafilatura.bare_extraction,
            html,
            url=url,
            with_metadata=True,
            include_comments=False,
            include_tables=False,
            favor_precision=True,
        )

        if document is None:
            raise ValueError(
                "Could not extract article content. "
                "Please paste the text manually."
            )

        data = document.as_dict()

        headline = (data.get("title") or "").strip()
        body = (data.get("text") or "").strip()

        if not headline:
            raise ValueError(
                "The article headline could not be extracted."
            )

        if len(headline) > 500:
            raise ValueError("The extracted headline is too long.")

        if len(body.split()) < MIN_ARTICLE_WORDS:
            raise ValueError(
                "Not enough article content was extracted. "
                "The website may restrict access."
            )

        if len(body) > MAX_ARTICLE_LENGTH:
            raise ValueError(
                "The article exceeds the supported length."
            )

        try:
            language = detect(body)
        except LangDetectException:
            language = "unknown"

        if language != "en":
            raise ValueError(
                "Veriscope currently supports English articles only."
            )

        return {
            "headline": headline,
            "body": body,
            "url": url,
            "publisher": (
                data.get("sitename") or parsed.hostname
            ),
            "publishedAt": data.get("date"),
            "provenance": "extracted",
        }
