from fastapi.responses import Response

from backend.services.pdf_report import (
    generate_pdf_report,
)
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import httpx

from fastapi import HTTPException

from backend.schemas import (
    ExtractRequest,
    ArticleResponse,
)

from backend.services.article_extractor import (
    extract_article,
)

from contextlib import asynccontextmanager

from backend.database import init_db

from backend.services.analysis_repository import (
    list_analyses as db_list_analyses,
    get_analysis as db_get_analysis,
)

from backend.schemas import AnalysisResponse, AnalysisRequest
from backend.services.inference import analyze_article
from backend.services.ml_bridge import bridge, ModelInputError, ModelUnavailable
from starlette.concurrency import run_in_threadpool

from backend.schemas import BenchmarkArticle

from backend.services.benchmark_library import (
    BenchmarkLibraryError,
    filter_benchmark_articles,
    benchmark_statistics,
)

from backend.schemas import (
    ResearchTransformRequest,
    ResearchTransformResponse,
)

from backend.services.research_lab import (
    get_transformations,
    transform_article,
)

from fastapi import Query

from backend.schemas import NewsSearchResult

from backend.services.news_search import (
    NewsSearchError,
    search_news,
)

@asynccontextmanager
async def lifespan(app: FastAPI):

    init_db()

    try:
        yield
    finally:
        await run_in_threadpool(bridge.close)

app = FastAPI(
    title="Veriscope API",
    description="Research-powered news intelligence",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow the actual Veriscope frontend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8443",
        "http://127.0.0.1:8443",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Accept"],
)


@app.get("/")
def root():
    return {
        "message": "Welcome to Veriscope API",
        "version": "1.0.0",
    }


@app.get("/api/health")
def health():
    return {
        "status": "online",
        "service": "Veriscope",
        "model_loaded": bridge.is_loaded(),
    }


@app.get("/api/v1/model/metrics")
def model_metrics():
    return {
        "dataset": "ISOT",
        "totalArticles": 37719,
        "trainingArticles": 26393,
        "validationArticles": 5680,
        "testArticles": 5646,
        "models": [
            {
                "id": "tfidf-lr",
                "name": "TF-IDF + Logistic Regression",
                "accuracy": 98.44,
                "rocAuc": 0.9982836260128776,
            },
            {
                "id": "ehcan-text",
                "name": "eHCAN Text Only",
                "accuracy": 99.70,
                "rocAuc": 0.9999002978380106,
            },
            {
                "id": "ehcan-full",
                "name": "eHCAN + Stylistic + VADER",
                "accuracy": 99.82,
                "rocAuc": 0.9999865541613603,
            },
        ],
    }




@app.get(
    "/api/v1/analyses",
    response_model=list[AnalysisResponse],
    tags=["Investigations"],
)
def list_analyses():

    init_db()

    return db_list_analyses()


@app.get(
    "/api/v1/analyses/{analysis_id}",
    response_model=AnalysisResponse,
    tags=["Investigations"],
)
def get_analysis(analysis_id: str):

    init_db()

    report = db_get_analysis(analysis_id)

    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Investigation not found.",
        )

    return report




@app.get(
    "/api/v1/demo/articles",
    response_model=list[BenchmarkArticle],
    tags=["Benchmark Library"],
)
def demo_articles(label: int | None = None):

    if label is not None and label not in (0, 1):
        raise HTTPException(
            status_code=422,
            detail="Label must be 0 (Fake) or 1 (Real).",
        )

    try:
        return filter_benchmark_articles(
            label=label
        )

    except BenchmarkLibraryError as error:
        raise HTTPException(
            status_code=500,
            detail="The benchmark library is invalid.",
        ) from error


@app.get(
    "/api/v1/benchmark/statistics",
    tags=["Benchmark Library"],
)
def get_benchmark_statistics():

    try:
        return benchmark_statistics()

    except BenchmarkLibraryError as error:
        raise HTTPException(
            status_code=500,
            detail="The benchmark library is invalid.",
        ) from error



@app.post(
    "/api/v1/articles/extract",
    response_model=ArticleResponse,
    tags=["Articles"],
)
async def extract_article_endpoint(
    request: ExtractRequest,
):
    try:
        return await extract_article(str(request.url))

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except (httpx.TimeoutException, TimeoutError) as error:
        raise HTTPException(
            status_code=504,
            detail="The article website took too long to respond.",
        ) from error

    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502,
            detail=(
                "The website refused the request or "
                "the article is unavailable. "
                "Please use manual text entry."
            ),
        ) from error

    except httpx.RequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to the article website.",
        ) from error


@app.post(
    "/api/v1/articles/analyze",
    response_model=AnalysisResponse,
    tags=["Articles"],
)
def analyze_article_endpoint(request: AnalysisRequest):
    try:
        init_db()
        return analyze_article(request)
    except ModelInputError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except ModelUnavailable as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except BenchmarkLibraryError as error:
        raise HTTPException(status_code=500, detail="The benchmark library is invalid.") from error


@app.get(
    "/api/v1/research/transformations",
    tags=["Research Lab"],
)
def list_research_transformations():

    return get_transformations()


@app.post(
    "/api/v1/research/transform",
    response_model=ResearchTransformResponse,
    tags=["Research Lab"],
)
def research_transform(
    request: ResearchTransformRequest,
):

    try:

        return transform_article(
            text=request.text,
            transformation=request.transformation,
            seed=request.seed,
        )

    except ValueError as error:

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error


@app.get(
    "/api/v1/analyses/{analysis_id}/pdf",
    tags=["Investigations"],
    responses={
        200: {
            "content": {
                "application/pdf": {}
            },
            "description": "Download investigation PDF",
        }
    },
    response_class=Response,
)
def download_analysis_pdf(analysis_id: str):

    init_db()

    report = db_get_analysis(analysis_id)

    if report is None:
        raise HTTPException(
            status_code=404,
            detail="Investigation not found.",
        )

    pdf = generate_pdf_report(report)

    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                'attachment; filename="veriscope-report.pdf"'
            ),
            "Cache-Control": "no-store",
        },
    )


@app.get(
    "/api/v1/news/search",
    response_model=list[NewsSearchResult],
    tags=["News Discovery"],
)
async def news_search(
    q: str = Query(
        min_length=1,
        max_length=200,
    ),
):

    try:

        return await search_news(q)

    except ValueError as error:

        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except NewsSearchError as error:

        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error
