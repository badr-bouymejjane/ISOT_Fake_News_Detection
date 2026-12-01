
import sqlite3

import pytest

from pydantic import ValidationError

from backend.database import (
    init_db,
    get_connection,
)

from backend.services.analysis_repository import (
    save_analysis,
    get_analysis,
    list_analyses,
    delete_analysis,
    count_analyses,
)


@pytest.fixture
def db_path(tmp_path):

    path = tmp_path / "test_veriscope.db"

    init_db(path)

    return path


@pytest.fixture
def sample_report():

    # Synthetic fixture for tests only.
    # These are not actual model predictions.

    return {
        "id": "test-analysis-001",
        "article": {
            "headline": "Synthetic test article",
            "body": (
                "This fictional article is "
                "used for database testing only."
            ),
            "url": None,
            "publisher": None,
            "publishedAt": None,
            "provenance": "synthetic",
        },
        "createdAt": "2026-12-01T12:00:00Z",
        "status": "completed",
        "primaryModel": "ehcan-full",
        "predictions": [
            {
                "modelId": "ehcan-full",
                "label": 0,
                "rawScore": 0.2,
                "scoreType": "test-fixture-only",
            }
        ],
        "attention": None,
        "sentiment": None,
        "truncation": None,
        "isDemo": False,
    }


def test_database_creation(db_path):

    assert db_path.exists()


def test_database_initialization_is_repeatable(db_path):

    init_db(db_path)

    assert count_analyses(db_path) == 0


def test_empty_database(db_path):

    assert list_analyses(db_path) == []

    assert count_analyses(db_path) == 0


def test_save_and_retrieve(
    db_path,
    sample_report,
):

    saved = save_analysis(
        sample_report,
        db_path,
    )

    retrieved = get_analysis(
        saved["id"],
        db_path,
    )

    assert retrieved == saved

    assert count_analyses(db_path) == 1


def test_label_zero_preserved(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    result = get_analysis(
        sample_report["id"],
        db_path,
    )

    assert result["predictions"][0]["label"] == 0


def test_missing_analysis(db_path):

    assert get_analysis(
        "unknown-id",
        db_path,
    ) is None


def test_persistence(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    init_db(db_path)

    result = get_analysis(
        sample_report["id"],
        db_path,
    )

    assert result is not None


def test_history_order(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    second_report = {
        **sample_report,
        "id": "test-analysis-002",
        "createdAt": "2026-12-01T13:00:00Z",
    }

    save_analysis(second_report, db_path)

    history = list_analyses(db_path)

    assert len(history) == 2

    assert history[0]["id"] == (
        "test-analysis-002"
    )


def test_pagination(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    second = {
        **sample_report,
        "id": "test-analysis-002",
        "createdAt": "2026-12-01T13:00:00Z",
    }

    save_analysis(second, db_path)

    page = list_analyses(
        db_path,
        limit=1,
        offset=1,
    )

    assert len(page) == 1

    assert page[0]["id"] == (
        "test-analysis-001"
    )


def test_duplicate_id_rejected(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    with pytest.raises(sqlite3.IntegrityError):

        save_analysis(
            sample_report,
            db_path,
        )

    assert count_analyses(db_path) == 1


def test_delete_analysis(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    assert delete_analysis(
        sample_report["id"],
        db_path,
    ) is True

    assert count_analyses(db_path) == 0


def test_delete_unknown_analysis(db_path):

    assert delete_analysis(
        "unknown-id",
        db_path,
    ) is False


def test_reject_demo_prediction(
    db_path,
    sample_report,
):

    sample_report["isDemo"] = True

    with pytest.raises(ValidationError):

        save_analysis(sample_report, db_path)

    assert count_analyses(db_path) == 0


def test_reject_reserved_demo_id(
    db_path,
    sample_report,
):

    sample_report["id"] = "demo-test"

    with pytest.raises(ValidationError):

        save_analysis(sample_report, db_path)


def test_reject_invalid_model_label(
    db_path,
    sample_report,
):

    sample_report["predictions"][0]["label"] = 2

    with pytest.raises(ValidationError):

        save_analysis(sample_report, db_path)


def test_reject_incomplete_analysis(
    db_path,
    sample_report,
):

    sample_report["predictions"] = []

    with pytest.raises(ValidationError):

        save_analysis(sample_report, db_path)


def test_sql_parameters(
    db_path,
    sample_report,
):

    save_analysis(sample_report, db_path)

    suspicious_id = "' OR '1'='1"

    result = get_analysis(
        suspicious_id,
        db_path,
    )

    assert result is None

    assert count_analyses(db_path) == 1


def test_transaction_rollback(db_path):

    with pytest.raises(RuntimeError):

        with get_connection(db_path) as connection:

            connection.execute("""
                INSERT INTO analyses
                VALUES (?, ?, ?, ?, ?)
            """, (
                "rollback-test",
                "Test",
                "2026-12-01T12:00:00+00:00",
                "completed",
                "{}",
            ))

            raise RuntimeError(
                "Simulated transaction failure"
            )

    assert count_analyses(db_path) == 0
