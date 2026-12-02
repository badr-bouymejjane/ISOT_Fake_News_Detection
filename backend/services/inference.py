"""Validate provenance, run the local worker, and persist genuine reports."""
from datetime import datetime, timezone
from uuid import uuid4

from pydantic import ValidationError

from backend.schemas import AnalysisRequest, AnalysisResponse, StoredArticle
from backend.services.analysis_repository import save_analysis
from backend.services.benchmark_library import get_benchmark_article
from backend.services.ml_bridge import bridge, ModelInputError, ModelUnavailable


def resolve_article(article: StoredArticle) -> tuple[StoredArticle, bool]:
    if article.provenance == 'benchmark':
        record = get_benchmark_article(article.datasetId)
        if record is None:
            raise ModelInputError('Unknown benchmark dataset ID.')
        if (article.headline != record['headline'] or article.body != record['body']
                or article.datasetLabel != record['datasetLabel']):
            raise ModelInputError('Benchmark content or label differs from the stored record. Submit edited text as a new article.')
        return StoredArticle.model_validate(record), True
    if article.datasetId is not None or article.datasetLabel is not None:
        raise ModelInputError('Only verified benchmark articles may carry a dataset ID or label.')
    return article, False


def analyze_article(request: AnalysisRequest):
    article, already_clean = resolve_article(request.article)
    result = bridge.predict(article.headline, article.body, already_clean=already_clean,
                            models=request.models, include_attention=request.includeAttention)
    try:
        report = AnalysisResponse.model_validate({
            'id': str(uuid4()), 'article': article, 'createdAt': datetime.now(timezone.utc),
            'status': 'completed', 'isDemo': False,
            **{key: result[key] for key in ('primaryModel','predictions','attention','sentiment','truncation')},
        })
        if set(p.modelId for p in report.predictions) != set(request.models):
            raise ValueError('Unexpected model selection')
        if any(p.label is None or p.rawScore is None or not 0 <= p.rawScore <= 1 for p in report.predictions):
            raise ValueError('Invalid prediction')
        expected_primary = next(m for m in ('ehcan-full','ehcan-text','tfidf-lr') if m in request.models)
        if report.primaryModel != expected_primary or report.sentiment is None or report.truncation is None:
            raise ValueError('Incomplete report')
        if request.includeAttention and expected_primary != 'tfidf-lr':
            if report.attention is None or report.attention.modelId != expected_primary or not report.attention.sentences:
                raise ValueError('Missing model attention')
        elif report.attention is not None:
            raise ValueError('Unexpected attention')
    except (ValidationError, ValueError, KeyError, TypeError) as exc:
        raise ModelUnavailable('ML worker returned an invalid analysis.') from exc
    return save_analysis(report)
