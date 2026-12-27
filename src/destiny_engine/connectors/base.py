"""Schémas unifiés pour les cotes et données (pdf/2 §02)."""

from datetime import datetime
from pydantic import BaseModel, Field


class MarketQuote(BaseModel):
    """Cotation normalisée issue d'un marché de prédiction ou bookmaker."""

    source: str  # "polymarket" | "kalshi" | "sportsbook" | "mock"
    market_id: str
    title: str
    outcome_label: str = "YES"
    yes_bid: float = Field(ge=0.0, le=1.0)
    yes_ask: float = Field(ge=0.0, le=1.0)
    volume: float | None = None
    theme: str = "general"
    url: str | None = None
    closes_at: datetime | None = None


class SportsOdds(BaseModel):
    """Cotes bookmaker (converties en cotes décimales) attachées à un match ESPN."""

    provider: str = "DraftKings"
    details: str | None = None
    home_ml_decimal: float | None = None
    draw_ml_decimal: float | None = None
    away_ml_decimal: float | None = None
    home_ml_open_decimal: float | None = None
    away_ml_open_decimal: float | None = None
    over_under_line: float | None = None
    over_decimal: float | None = None
    under_decimal: float | None = None
    spread_home_line: str | None = None
    spread_home_decimal: float | None = None
    vig_pct: float | None = None


class SportsEvent(BaseModel):
    """Événement sportif normalisé (scoreboard / schedule / odds)."""

    source: str
    event_id: str
    league: str
    name: str
    home_team: str
    away_team: str
    home_score: int | None = None
    away_score: int | None = None
    status: str = "scheduled"
    start_time: datetime | None = None
    odds: SportsOdds | None = None
