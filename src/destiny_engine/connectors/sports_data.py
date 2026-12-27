"""Connecteur données & cotes sportives (pdf/2 §02 : ESPN API avec cotes DraftKings)."""

from datetime import datetime
from typing import Any

import httpx

from destiny_engine.connectors.base import SportsEvent, SportsOdds

ESPN_LEAGUE_PATHS = {
    "ligue1": "soccer/fra.1",
    "epl": "soccer/eng.1",
    "soccer_epl": "soccer/eng.1",
    "ucl": "soccer/uefa.champions",
    "laliga": "soccer/esp.1",
    "serie_a": "soccer/ita.1",
    "bundesliga": "soccer/ger.1",
    "nfl": "football/nfl",
    "nba": "basketball/nba",
    "mlb": "baseball/mlb",
    "nhl": "hockey/nhl",
    "cfb": "football/college-football",
}


def _american_str_to_decimal(val: Any) -> float | None:
    if val is None or val == "":
        return None
    s = str(val).strip().upper()
    if s == "EVEN":
        return 2.0
    try:
        am = float(s.replace("+", ""))
    except ValueError:
        return None
    if am == 0:
        return None
    if am > 0:
        return round(1.0 + am / 100.0, 3)
    return round(1.0 + 100.0 / abs(am), 3)


def _extract_odds(comp: dict[str, Any]) -> SportsOdds | None:
    odds_list = comp.get("odds")
    if not odds_list:
        return None
    o = odds_list[0]
    provider = str(o.get("provider", {}).get("name", "DraftKings"))
    ml = o.get("moneyline") or {}
    home_close = (ml.get("home") or {}).get("close", {}).get("odds")
    away_close = (ml.get("away") or {}).get("close", {}).get("odds")
    home_open = (ml.get("home") or {}).get("open", {}).get("odds")
    away_open = (ml.get("away") or {}).get("open", {}).get("odds")

    home_dec = _american_str_to_decimal(home_close)
    away_dec = _american_str_to_decimal(away_close)
    draw_raw = (o.get("drawOdds") or {}).get("moneyLine")
    draw_dec = _american_str_to_decimal(draw_raw)

    total = o.get("total") or {}
    over_dec = _american_str_to_decimal((total.get("over") or {}).get("close", {}).get("odds"))
    under_dec = _american_str_to_decimal((total.get("under") or {}).get("close", {}).get("odds"))

    spread = o.get("pointSpread") or {}
    spread_home = (spread.get("home") or {}).get("close") or {}
    spread_home_line = spread_home.get("line")
    spread_home_dec = _american_str_to_decimal(spread_home.get("odds"))

    ml_decimals = [x for x in (home_dec, draw_dec, away_dec) if x is not None and x > 1.0]
    vig_pct = (
        round((sum(1.0 / x for x in ml_decimals) - 1.0) * 100.0, 2)
        if len(ml_decimals) >= 2
        else None
    )

    return SportsOdds(
        provider=provider,
        details=o.get("details"),
        home_ml_decimal=home_dec,
        draw_ml_decimal=draw_dec,
        away_ml_decimal=away_dec,
        home_ml_open_decimal=_american_str_to_decimal(home_open),
        away_ml_open_decimal=_american_str_to_decimal(away_open),
        over_under_line=float(o["overUnder"]) if o.get("overUnder") is not None else None,
        over_decimal=over_dec,
        under_decimal=under_dec,
        spread_home_line=str(spread_home_line) if spread_home_line is not None else None,
        spread_home_decimal=spread_home_dec,
        vig_pct=vig_pct,
    )


def fetch_espn_scoreboard(league: str = "ligue1") -> list[SportsEvent]:
    """Récupère les matchs du jour, scores et cotes DraftKings via l'API publique ESPN."""
    path = ESPN_LEAGUE_PATHS.get(league.lower())
    if not path:
        raise ValueError(f"Ligue inconnue '{league}'. Choix: {list(ESPN_LEAGUE_PATHS.keys())}")

    url = f"https://site.api.espn.com/apis/site/v2/sports/{path}/scoreboard"
    with httpx.Client(timeout=10.0) as client:
        resp = client.get(url)
        resp.raise_for_status()
        data = resp.json()

    events: list[SportsEvent] = []
    for ev in data.get("events", []):
        comps = ev.get("competitions", [])
        if not comps:
            continue
        comp = comps[0]
        competitors = comp.get("competitors", [])
        home = next((c for c in competitors if c.get("homeAway") == "home"), None)
        away = next((c for c in competitors if c.get("homeAway") == "away"), None)
        if not home or not away:
            continue

        def _parse_score(c_obj: dict[str, Any]) -> int | None:
            val = c_obj.get("score")
            try:
                return int(val) if val is not None and val != "" else None
            except ValueError:
                return None

        raw_date = ev.get("date")
        start_dt: datetime | None = None
        if isinstance(raw_date, str) and raw_date:
            try:
                start_dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
            except ValueError:
                start_dt = None

        events.append(
            SportsEvent(
                source="espn",
                event_id=str(ev.get("id", "")),
                league=league.upper(),
                name=str(ev.get("name", "")),
                home_team=str(home.get("team", {}).get("displayName", "")),
                away_team=str(away.get("team", {}).get("displayName", "")),
                home_score=_parse_score(home),
                away_score=_parse_score(away),
                status=str(ev.get("status", {}).get("type", {}).get("description", "scheduled")),
                start_time=start_dt,
                odds=_extract_odds(comp),
            )
        )
    return events
