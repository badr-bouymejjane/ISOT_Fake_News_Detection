
import sqlite3

from contextlib import contextmanager
from pathlib import Path


DATABASE_PATH = (
    Path(__file__).resolve().parent
    / "storage"
    / "veriscope.db"
)


@contextmanager
def get_connection(db_path=None):

    path = Path(db_path or DATABASE_PATH)

    path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    connection = sqlite3.connect(
        str(path),
        timeout=10,
    )

    connection.row_factory = sqlite3.Row

    try:
        connection.execute(
            "PRAGMA foreign_keys = ON"
        )

        yield connection

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


def init_db(db_path=None):

    with get_connection(db_path) as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                headline TEXT NOT NULL,
                created_at TEXT NOT NULL,
                status TEXT NOT NULL
                    CHECK(status = 'completed'),
                report_json TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_analyses_created_at
            ON analyses(created_at DESC)
        """)
