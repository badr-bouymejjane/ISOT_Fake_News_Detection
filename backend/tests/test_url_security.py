
import asyncio
import socket
from unittest.mock import AsyncMock

import pytest

from backend.services.article_extractor import validate_url


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "url",
    [
        "http://www.theguardian.com/article",
        "ftp://www.theguardian.com/article",
        "file:///C:/Windows/system.ini",
    ],
)
async def test_reject_unsafe_protocols(url):

    with pytest.raises(ValueError):
        await validate_url(url)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "url",
    [
        "https://localhost/article",
        "https://127.0.0.1/article",
        "https://192.168.1.1/article",
        "https://10.0.0.1/article",
        "https://[::1]/article",
    ],
)
async def test_reject_private_destinations(url):

    with pytest.raises(ValueError):
        await validate_url(url)


@pytest.mark.asyncio
async def test_reject_unsupported_domain():

    with pytest.raises(ValueError, match="not supported"):
        await validate_url(
            "https://example.com/article"
        )


@pytest.mark.asyncio
async def test_reject_embedded_credentials():

    with pytest.raises(ValueError, match="credentials"):
        await validate_url(
            "https://user:password@www.theguardian.com/article"
        )


@pytest.mark.asyncio
async def test_reject_unsupported_port():

    with pytest.raises(ValueError, match="port"):
        await validate_url(
            "https://www.theguardian.com:8080/article"
        )


@pytest.mark.asyncio
async def test_reject_domain_impersonation():

    with pytest.raises(ValueError, match="not supported"):
        await validate_url(
            "https://www.theguardian.com.example.com/article"
        )


@pytest.mark.asyncio
async def test_allowed_domain(monkeypatch):

    loop = asyncio.get_running_loop()

    mocked_dns = AsyncMock(
        return_value=[
            (
                socket.AF_INET,
                socket.SOCK_STREAM,
                socket.IPPROTO_TCP,
                "",
                ("93.184.216.34", 443),
            )
        ]
    )

    monkeypatch.setattr(
        loop,
        "getaddrinfo",
        mocked_dns,
    )

    result = await validate_url(
        "https://www.theguardian.com/world/example"
    )

    assert result.hostname == "www.theguardian.com"
    assert result.scheme == "https"

    mocked_dns.assert_awaited_once()


@pytest.mark.asyncio
async def test_reject_dns_to_private_ip(monkeypatch):

    loop = asyncio.get_running_loop()

    monkeypatch.setattr(
        loop,
        "getaddrinfo",
        AsyncMock(
            return_value=[
                (
                    socket.AF_INET,
                    socket.SOCK_STREAM,
                    socket.IPPROTO_TCP,
                    "",
                    ("127.0.0.1", 443),
                )
            ]
        ),
    )

    with pytest.raises(
        ValueError,
        match="Private network",
    ):
        await validate_url(
            "https://www.theguardian.com/article"
        )


@pytest.mark.asyncio
async def test_dns_resolution_failure(monkeypatch):

    loop = asyncio.get_running_loop()

    monkeypatch.setattr(
        loop,
        "getaddrinfo",
        AsyncMock(
            side_effect=socket.gaierror(
                "DNS resolution failed"
            )
        ),
    )

    with pytest.raises(
        ValueError,
        match="Could not resolve",
    ):
        await validate_url(
            "https://www.theguardian.com/article"
        )
