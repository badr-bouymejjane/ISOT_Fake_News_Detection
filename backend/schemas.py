
from typing import Literal

from pydantic import BaseModel, HttpUrl, Field
from datetime import datetime
from pydantic import ConfigDict, model_validator


class ExtractRequest(BaseModel):
    url: HttpUrl


class ArticleResponse(BaseModel):
    headline: str = Field(min_length=1, max_length=500)
    body: str = Field(min_length=1, max_length=100000)
    url: str
    publisher: str | None = None
    publishedAt: str | None = None
    provenance: Literal["extracted"] = "extracted"


ModelId = Literal[
    "tfidf-lr",
    "ehcan-text",
    "ehcan-full",
]

ModelLabel = Literal[0, 1]


class StoredArticle(BaseModel):

    model_config = ConfigDict(extra="allow")

    headline: str = Field(
        min_length=1,
        max_length=500,
    )

    body: str = Field(
        min_length=1,
        max_length=100000,
    )

    url: HttpUrl | None = None

    publisher: str | None = None

    publishedAt: str | None = None

    provenance: Literal[
        "manual",
        "extracted",
        "benchmark",
        "synthetic",
    ]

    datasetId: str | None = None

    datasetLabel: ModelLabel | None = None

    demoReportId: str | None = None

    @model_validator(mode="after")
    def validate_provenance(self):

        if self.provenance == "benchmark":
            if not self.datasetId:
                raise ValueError(
                    "Benchmark articles require a dataset ID."
                )

        if self.demoReportId is not None:
            raise ValueError(
                "Live reports cannot reference demo reports."
            )

        return self


class ModelPrediction(BaseModel):

    modelId: ModelId

    label: ModelLabel | None

    rawScore: float | None = Field(
        allow_inf_nan=False
    )

    scoreType: str


class AttentionWord(BaseModel):

    text: str

    weight: float = Field(
        ge=0,
        allow_inf_nan=False,
    )


class AttentionSentence(BaseModel):

    text: str

    weight: float = Field(
        ge=0,
        allow_inf_nan=False,
    )

    words: list[AttentionWord]


class AttentionData(BaseModel):

    modelId: ModelId

    sentences: list[AttentionSentence]

    note: str | None = None


class VaderSentiment(BaseModel):

    positive: float = Field(ge=0, le=1)

    neutral: float = Field(ge=0, le=1)

    negative: float = Field(ge=0, le=1)

    compound: float = Field(ge=-1, le=1)


class TruncationInfo(BaseModel):

    applied: bool

    originalWords: int = Field(ge=0)

    processedWords: int = Field(ge=0)

    originalSentences: int = Field(ge=0)

    processedSentences: int = Field(ge=0)

    note: str | None = None

    @model_validator(mode="after")
    def validate_counts(self):

        if self.processedWords > self.originalWords:
            raise ValueError("Invalid processed word count.")

        if (
            self.processedSentences
            > self.originalSentences
        ):
            raise ValueError(
                "Invalid processed sentence count."
            )

        return self


class AnalysisResponse(BaseModel):

    id: str = Field(
        min_length=1,
        max_length=100,
    )

    article: StoredArticle

    createdAt: datetime

    status: Literal["completed"] = "completed"

    primaryModel: ModelId

    predictions: list[ModelPrediction] = Field(
        min_length=1
    )

    attention: AttentionData | None = None

    sentiment: VaderSentiment | None = None

    truncation: TruncationInfo | None = None

    isDemo: Literal[False] = False

    @model_validator(mode="after")
    def validate_live_analysis(self):

        if self.id.startswith("demo-"):
            raise ValueError(
                "Demo report IDs are reserved."
            )

        if self.createdAt.utcoffset() is None:
            raise ValueError(
                "Analysis timestamp must include a timezone."
            )

        model_ids = [
            p.modelId for p in self.predictions
        ]

        if len(model_ids) != len(set(model_ids)):
            raise ValueError(
                "Duplicate model predictions."
            )

        primary = next(
            (
                p for p in self.predictions
                if p.modelId == self.primaryModel
            ),
            None,
        )

        if primary is None or primary.label is None:
            raise ValueError(
                "A completed analysis requires "
                "a primary model prediction."
            )

        return self



class BenchmarkArticle(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )

    id: str = Field(
        min_length=1,
        max_length=100,
    )

    headline: str = Field(
        min_length=1,
        max_length=500,
    )

    body: str = Field(
        min_length=1,
        max_length=100000,
    )

    url: HttpUrl | None = None

    publisher: str | None = None

    publishedAt: str | None = None

    provenance: Literal["benchmark"] = "benchmark"

    category: str | None = None

    datasetId: str = Field(
        min_length=1,
        max_length=200,
    )

    datasetLabel: int = Field(
        strict=True,
        ge=0,
        le=1,
    )

    @model_validator(mode="after")
    def validate_benchmark(self):

        if self.id.startswith("demo-"):
            raise ValueError(
                "Benchmark IDs cannot use the demo- prefix."
            )

        return self


class ResearchTransformRequest(BaseModel):

    text: str = Field(
        min_length=1,
        max_length=100000,
    )

    transformation: Literal[
        "remove_source",
        "lowercase",
        "remove_punctuation",
        "normalize_whitespace",
        "shuffle_sentences",
    ]

    seed: int = Field(
        default=42,
        ge=0,
        le=2147483647,
    )


class ResearchTextStatistics(BaseModel):

    characters: int = Field(ge=0)

    words: int = Field(ge=0)

    sentences: int = Field(ge=0)


class ResearchTransformResponse(BaseModel):

    transformation: str

    name: str

    description: str

    originalText: str

    transformedText: str

    changed: bool

    seed: int | None = None

    originalStatistics: ResearchTextStatistics

    transformedStatistics: ResearchTextStatistics

    wordDifference: int

    characterDifference: int


class NewsSearchResult(BaseModel):

    headline: str = Field(
        min_length=1,
        max_length=1000,
    )

    url: HttpUrl

    publisher: str | None = None

    publishedAt: str | None = None



class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    article: StoredArticle
    models: list[ModelId] = Field(min_length=1, max_length=3)
    includeAttention: bool
    englishConfirmed: bool

    @model_validator(mode="after")
    def validate_request(self):
        if not self.englishConfirmed:
            raise ValueError("Confirm that the article is in English.")
        if not self.article.headline.strip() or not self.article.body.strip():
            raise ValueError("Headline and body cannot be blank.")
        if len(set(self.models)) != len(self.models):
            raise ValueError("Duplicate model selection.")
        return self
