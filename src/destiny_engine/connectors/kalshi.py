"""Connecteur lecture seule pour Kalshi (API publique v2)."""

import httpx

from destiny_engine.connectors.base import MarketQuote

KALSHI_MARKETS_URL = "https://api.elections.kalshi.com/trade-api/v2/markets"


def _parse_kalshi_price(market: dict, dollars_key: str, cents_key: str) -> float | None:
    """Parse un prix Kalshi v2 (string `*_dollars` en priorité, fallback centimes entiers)."""
    raw_dollars = market.get(dollars_key)
    if raw_dollars is not None:
        try:
            return float(raw_dollars)
        except (ValueError, TypeError):
            return None
    raw_cents = market.get(cents_key)
    if raw_cents is not None:
        try:
            return float(raw_cents) / 100.0
        except (ValueError, TypeError):
            return None
    return None


def fetch_kalshi_markets(
    limit: int = 20,
    status: str = "open",
    mve_filter: str | None = "exclude",
) -> list[MarketQuote]:
    """Récupère les marchés ouverts depuis l'API publique Kalshi v2."""
    params: dict[str, str | int] = {"limit": limit, "status": status}
    if mve_filter:
        params["mve_filter"] = mve_filter

    with httpx.Client(timeout=10.0) as client:
        resp = client.get(KALSHI_MARKETS_URL, params=params)
        resp.raise_for_status()
        data = resp.json()

    quotes: list[MarketQuote] = []
    for m in data.get("markets", []):
        yes_bid = _parse_kalshi_price(m, "yes_bid_dollars", "yes_bid")
        yes_ask = _parse_kalshi_price(m, "yes_ask_dollars", "yes_ask")
        if yes_ask is None or yes_ask <= 0.0 or yes_ask >= 1.0:
            continue
        bid = max(0.0, min(yes_ask, yes_bid if yes_bid is not None else 0.0))
        ask = min(0.999, max(0.001, yes_ask))
        if bid > ask:
            bid = ask

        raw_vol = m.get("volume_fp") if m.get("volume_fp") is not None else m.get("volume")
        try:
            volume = float(raw_vol or 0.0)
        except (ValueError, TypeError):
            volume = 0.0

        ticker = str(m.get("ticker", ""))
        quotes.append(
            MarketQuote(
                source="kalshi",
                market_id=ticker,
                title=str(m.get("title", ticker)),
                outcome_label="YES",
                yes_bid=bid,
                yes_ask=ask,
                volume=volume,
                theme=str(m.get("category") or "general"),
                url=f"https://kalshi.com/markets/{ticker.lower()}" if ticker else None,
            )
        )
    return quotes
