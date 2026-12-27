"""Connecteur lecture seule pour Polymarket (Gamma API publique)."""

import json
import httpx

from destiny_engine.connectors.base import MarketQuote

GAMMA_API_URL = "https://gamma-api.polymarket.com/markets"


def fetch_polymarket_markets(limit: int = 20, active: bool = True) -> list[MarketQuote]:
    """Récupère les marchés actifs depuis l'API publique Gamma de Polymarket."""
    params = {
        "limit": limit,
        "active": str(active).lower(),
        "closed": "false",
        "order": "volume",
        "ascending": "false",
    }
    with httpx.Client(timeout=10.0) as client:
        resp = client.get(GAMMA_API_URL, params=params)
        resp.raise_for_status()
        rows = resp.json()

    quotes: list[MarketQuote] = []
    for row in rows:
        prices_raw = row.get("outcomePrices")
        if not prices_raw:
            continue
        try:
            prices = json.loads(prices_raw) if isinstance(prices_raw, str) else prices_raw
            yes_price = float(prices[0])
        except (ValueError, TypeError, IndexError):
            continue
        if not (0.0 < yes_price < 1.0):
            continue

        best_bid = float(row.get("bestBid") or max(0.01, yes_price - 0.01))
        best_ask = float(row.get("bestAsk") or min(0.99, yes_price + 0.01))
        if best_bid > best_ask:
            best_bid, best_ask = min(best_bid, best_ask), max(best_bid, best_ask)

        slug = row.get("slug", "")
        quotes.append(
            MarketQuote(
                source="polymarket",
                market_id=str(row.get("id", slug)),
                title=str(row.get("question", "Unknown")),
                outcome_label="YES",
                yes_bid=min(max(best_bid, 0.001), 0.999),
                yes_ask=min(max(best_ask, 0.001), 0.999),
                volume=float(row.get("volumeNum") or 0.0),
                theme=str(row.get("category") or "general"),
                url=f"https://polymarket.com/event/{slug}" if slug else None,
            )
        )
    return quotes
