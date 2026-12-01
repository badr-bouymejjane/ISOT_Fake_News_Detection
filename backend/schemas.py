
from typing import Literal

from pydantic import BaseModel, HttpUrl, Field


class ExtractRequest(BaseModel):
    url: HttpUrl


class ArticleResponse(BaseModel):
    headline: str = Field(min_length=1, max_length=500)
    body: str = Field(min_length=1, max_length=100000)
    url: str
    publisher: str | None = None
    publishedAt: str | None = None
    provenance: Literal["extracted"] = "extracted"
