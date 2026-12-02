"""Build the local preview's Market responses from provider data."""

from dataclasses import dataclass
import json
from urllib.parse import parse_qs

from market_api import crypto_history, daily_prices, euronext_history, market_archive, vietnam_history, yahoo_history


DAILY = "/api/markets/daily"
ARCHIVE = "/api/markets/archive"
CRYPTO = "/api/markets/crypto"
VIETNAM = "/api/markets/vietnam"
EURONEXT = "/api/markets/euronext"
YAHOO = "/api/markets/yahoo"
MARKET_PATHS = frozenset({DAILY, ARCHIVE, CRYPTO, VIETNAM, EURONEXT, YAHOO})


@dataclass(frozen=True)
class MarketResponse:
    body: bytes
    content_type: str = "application/json"
    status: int = 200
    headers: tuple[tuple[str, str], ...] = ()


def market_response(path, raw_query):
    query = parse_qs(raw_query, keep_blank_values=True)

    def parameter(name):
        values = query.get(name, [])
        return values[0] if len(values) == 1 else ""

    if path == DAILY:
        return MarketResponse(json.dumps(daily_prices(parameter("symbol"))).encode())
    if path == CRYPTO:
        body, content_type = crypto_history(parameter("symbol"), parameter("source"))
        return MarketResponse(body, content_type=content_type)
    if path == VIETNAM:
        return MarketResponse(vietnam_history(parameter("symbol")))
    if path == EURONEXT:
        return MarketResponse(euronext_history(parameter("symbol")))
    if path == YAHOO:
        return MarketResponse(yahoo_history(parameter("symbol")))
    if path == ARCHIVE:
        body, content_range, etag = market_archive(parameter("start"), parameter("end"))
        return MarketResponse(body, content_type="application/octet-stream", status=206,
                              headers=(("Content-Range", content_range), ("ETag", etag)))
    raise ValueError(f"Unsupported Markets path: {path}")
