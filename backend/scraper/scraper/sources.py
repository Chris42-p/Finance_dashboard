"""Registry of every external source the scraper may touch.

A source runs only when allowed=True. Before flipping it, read the site's terms
and robots.txt, then fill terms_url, licence and checked_on. Prefer official
APIs, issuer downloads and open-data portals over HTML scraping.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Source:
    key: str
    description: str
    url: str
    kind: str                 # 'distributions' | 'prices' | 'pois' | 'news'
    allowed: bool = False     # stays False until terms are checked
    terms_url: str | None = None
    licence: str | None = None
    checked_on: str | None = None   # ISO date the terms were read
    notes: str = ""


SOURCES: list[Source] = [
    Source(
        key="osm_overpass",
        description="Parks, schools and food places from OpenStreetMap via the Overpass API",
        url="https://overpass-api.de/api/interpreter",
        kind="pois",
        licence="ODbL-1.0",
        notes="ODbL needs attribution and share-alike on the derived database. "
              "Public Overpass servers have usage limits; check them, or load a "
              "regional extract instead of querying the API.",
    ),
    Source(
        key="bmo_newsroom_rss",
        description="BMO newsroom RSS",
        url="https://newsroom.bmo.com/rss?rsspage=2429",
        kind="news",
        notes="Feed URL confirmed in the prototype research; terms not yet recorded.",
    ),
    Source(
        key="sedar_plus",
        description="SEDAR+ filings",
        url="https://www.sedarplus.ca/",
        kind="news",
        allowed=False,
        notes="Terms bar scraping and automated access. Link to it only. Do not enable.",
    ),
]


def get(key: str) -> Source:
    for s in SOURCES:
        if s.key == key:
            return s
    raise KeyError(key)
