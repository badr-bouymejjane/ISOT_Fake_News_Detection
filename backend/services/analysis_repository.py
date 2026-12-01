
import json

from datetime import timezone

from backend.database import get_connection
from backend.schemas import AnalysisResponse


def save_analysis(report, db_path=None):

    if isinstance(report, AnalysisResponse):
        report = report.model_dump(mode="json")

    validated = AnalysisResponse.model_validate(
        report
    )

    data = validated.model_dump(mode="json")

    created_at = (
        validated.createdAt
        .astimezone(timezone.utc)
        .isoformat()
    )

    data["createdAt"] = created_at

    payload = json.dumps(
        data,
        ensure_ascii=False,
        allow_nan=False,
    )

    with get_connection(db_path) as connection:

        connection.execute("""
            INSERT INTO analyses (
                id,
                headline,
                created_at,
                status,
                report_json
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            data["id"],
            data["article"]["headline"],
            created_at,
            data["status"],
            payload,
        ))

    return data


def get_analysis(analysis_id, db_path=None):

    with get_connection(db_path) as connection:

        row = connection.execute("""
            SELECT report_json
            FROM analyses
            WHERE id = ?
        """, (analysis_id,)).fetchone()

    if row is None:
        return None

    return json.loads(row["report_json"])


def list_analyses(
    db_path=None,
    limit=100,
    offset=0,
):

    if not 1 <= limit <= 1000:
        raise ValueError("Invalid limit.")

    if offset < 0:
        raise ValueError("Invalid offset.")

    with get_connection(db_path) as connection:

        rows = connection.execute("""
            SELECT report_json
            FROM analyses
            ORDER BY created_at DESC, id DESC
            LIMIT ? OFFSET ?
        """, (limit, offset)).fetchall()

    return [
        json.loads(row["report_json"])
        for row in rows
    ]


def delete_analysis(analysis_id, db_path=None):

    with get_connection(db_path) as connection:

        cursor = connection.execute("""
            DELETE FROM analyses
            WHERE id = ?
        """, (analysis_id,))

        return cursor.rowcount > 0


def count_analyses(db_path=None):

    with get_connection(db_path) as connection:

        row = connection.execute("""
            SELECT COUNT(*) AS total
            FROM analyses
        """).fetchone()

    return row["total"]
