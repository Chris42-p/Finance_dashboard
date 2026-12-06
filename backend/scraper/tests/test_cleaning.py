from datetime import date, timedelta

from scraper.cleaning import DistributionRow, PriceRow, clean

# Synthetic test rows only. Not real market data.
OK = {"ticker": "zwc.to", "price_date": "2026-11-28", "close": "22.12", "source": "test", "as_of": "2026-11-28"}


def test_accepts_and_normalises_ticker():
    r = clean(PriceRow, [OK])
    assert len(r.accepted) == 1 and r.accepted[0].ticker == "ZWC"


def test_rejects_missing_source_negative_price_and_future_date():
    future = (date.today() + timedelta(days=3)).isoformat()
    rows = [
        {**OK, "source": ""},
        {**OK, "close": "-1"},
        {**OK, "as_of": future},
    ]
    r = clean(PriceRow, rows)
    assert not r.accepted and len(r.rejected) == 3


def test_drops_duplicates():
    r = clean(PriceRow, [OK, dict(OK)])
    assert len(r.accepted) == 1 and r.rejected[0][1] == "duplicate row"


def test_pay_date_before_ex_date_rejected():
    row = {"ticker": "XIU", "ex_date": "2026-08-19", "pay_date": "2026-08-01", "amount": "0.287",
           "source": "test", "as_of": "2026-08-19"}
    assert clean(DistributionRow, [row]).rejected
