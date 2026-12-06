"""Scraper entry point. Runs once and exits (ECS scheduled task / compose run).

Usage: python -m scraper.main [source_key ...]
With no keys it runs every source with allowed=True.
"""
from __future__ import annotations

import logging
import os
import sys

import httpx
import psycopg
from tenacity import retry, stop_after_attempt, wait_exponential

from . import sources

log = logging.getLogger("scraper")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

USER_AGENT = os.environ.get("SCRAPER_USER_AGENT", "FinanceDashboardBot/0.1")


def db_dsn() -> str:
    if url := os.environ.get("DATABASE_URL"):
        return url
    # In ECS the RDS-managed secret is injected as separate variables.
    return (
        f"host={os.environ['DB_HOST']} port={os.environ.get('DB_PORT', '5432')} "
        f"dbname={os.environ['DB_NAME']} user={os.environ['DB_USER']} "
        f"password={os.environ['DB_PASSWORD']} sslmode=require"
    )


@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=30), reraise=True)
def fetch(client: httpx.Client, url: str, **kw) -> httpx.Response:
    r = client.get(url, **kw)
    r.raise_for_status()
    return r


def run_source(src: sources.Source, conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        cur.execute("INSERT INTO ingest_runs (source) VALUES (%s) RETURNING id", (src.key,))
        run_id = cur.fetchone()[0]
    conn.commit()
    try:
        # Each source gets its own fetch + parse module (FD-022). Until one is
        # written, record the run as failed instead of pretending it worked.
        raise NotImplementedError(f"no fetcher written for {src.key} yet")
    except Exception as e:  # noqa: BLE001 - recorded, then re-raised
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE ingest_runs SET status='failed', finished_at=now(), error=%s WHERE id=%s",
                (str(e)[:500], run_id),
            )
        conn.commit()
        raise


def main(keys: list[str]) -> int:
    chosen = [sources.get(k) for k in keys] if keys else [s for s in sources.SOURCES if s.allowed]
    blocked = [s.key for s in chosen if not s.allowed]
    if blocked:
        log.error("refusing to run sources that are not allowed yet: %s", ", ".join(blocked))
        return 2
    if not chosen:
        log.info("no sources are allowed yet; review terms in sources.py first")
        return 0
    failures = 0
    with psycopg.connect(db_dsn()) as conn:
        for src in chosen:
            try:
                run_source(src, conn)
            except Exception:
                failures += 1
                log.exception("source %s failed", src.key)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
