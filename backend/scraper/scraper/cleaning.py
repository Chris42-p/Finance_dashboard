"""Cleaning layer. Every scraped row passes through here before the database.

Rules:
- A row without source and as_of is refused.
- Types, ranges and units are checked; nothing is coerced into a plausible value.
- Rejected rows are returned with a reason so the run can record them.
"""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Generic, Iterable, Literal, TypeVar

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

Provenance = Literal["live", "fake", "guess", "unknown"]


class Provenanced(BaseModel):
    source: str = Field(min_length=1)
    as_of: date
    provenance: Provenance = "live"

    @field_validator("as_of")
    @classmethod
    def not_future(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("as_of is in the future")
        return v


class PriceRow(Provenanced):
    ticker: str = Field(pattern=r"^[A-Z0-9.\-]{1,10}$")
    price_date: date
    close: Decimal = Field(gt=0, max_digits=14, decimal_places=4)

    @field_validator("ticker", mode="before")
    @classmethod
    def normalise_ticker(cls, v: str) -> str:
        # "zwc.to" -> "ZWC". The exchange suffix is market metadata, not part of the key.
        v = str(v).strip().upper()
        for suffix in (".TO", ".V", ".NE", ".CN"):
            if v.endswith(suffix):
                v = v[: -len(suffix)]
        return v


class DistributionRow(Provenanced):
    ticker: str = Field(pattern=r"^[A-Z0-9.\-]{1,10}$")
    ex_date: date
    pay_date: date | None = None
    amount: Decimal = Field(ge=0, max_digits=14, decimal_places=6)

    @model_validator(mode="after")
    def pay_after_ex(self):
        if self.pay_date and self.pay_date < self.ex_date:
            raise ValueError("pay_date before ex_date")
        return self


class PoiRow(Provenanced):
    kind: Literal["park", "school", "food", "transit", "other"]
    name: str | None = None
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    licence: str = Field(min_length=1)
    source_id: str = Field(min_length=1)


M = TypeVar("M", bound=BaseModel)


class Result(BaseModel, Generic[M]):
    accepted: list[M]
    rejected: list[tuple[str, str]]   # (row_ref, reason) — no raw row contents


def clean(model: type[M], rows: Iterable[dict], ref_key: str | None = None) -> Result[M]:
    """Validate rows, drop exact duplicates, keep reasons for rejects."""
    accepted: list[M] = []
    rejected: list[tuple[str, str]] = []
    seen: set[str] = set()
    for i, raw in enumerate(rows):
        ref = str(raw.get(ref_key, i)) if ref_key else str(i)
        try:
            row = model.model_validate(raw)
        except ValidationError as e:
            reason = "; ".join(f"{'.'.join(map(str, err['loc']))}: {err['msg']}" for err in e.errors())
            rejected.append((ref, reason))
            continue
        key = row.model_dump_json()
        if key in seen:
            rejected.append((ref, "duplicate row"))
            continue
        seen.add(key)
        accepted.append(row)
    return Result[model](accepted=accepted, rejected=rejected)
