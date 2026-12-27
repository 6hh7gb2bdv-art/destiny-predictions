"""Serveur MCP FastMCP (pdf/2 §02-04) exposant Odds, Data, Projections & Risk Sizing."""

from dataclasses import asdict
from typing import Any

from mcp.server.mcpserver import MCPServer

from destiny_engine.connectors.kalshi import fetch_kalshi_markets
from destiny_engine.connectors.polymarket import fetch_polymarket_markets
from destiny_engine.connectors.sports_data import fetch_espn_scoreboard
from destiny_engine.core.bayesian import BayesianEvidence, bayesian_update, beta_shrinkage
from destiny_engine.core.edge import evaluate_trade
from destiny_engine.core.market import remove_overround
from destiny_engine.core.sizing import monte_carlo_drawdown, position_size
from destiny_engine.core.sports import evaluate_decimal_bet, evaluate_parlay, remove_vig_power
from destiny_engine.models.digital_option import digital_option_prob
from destiny_engine.models.game_sim import simulate_game, simulate_player_prop
from destiny_engine.models.poisson import predict_football_poisson

mcp = MCPServer("destiny-predictions-engine")


@mcp.tool()
def get_prediction_market_odds(source: str = "polymarket", limit: int = 10) -> list[dict[str, Any]]:
    """Récupère les cotes en direct depuis Polymarket ou Kalshi (pdf/2 Pilier 1: Odds)."""
    src = source.lower()
    if src == "polymarket":
        quotes = fetch_polymarket_markets(limit=limit)
    elif src == "kalshi":
        quotes = fetch_kalshi_markets(limit=limit)
    else:
        raise ValueError("source doit être 'polymarket' ou 'kalshi'.")
    return [q.model_dump(mode="json") for q in quotes]


@mcp.tool()
def get_sports_scoreboard(league: str = "nba") -> list[dict[str, Any]]:
    """Récupère les matchs et scores en direct via ESPN (pdf/2 Pilier 2: Data)."""
    events = fetch_espn_scoreboard(league=league)
    return [e.model_dump(mode="json") for e in events]


@mcp.tool()
def analyze_market_edge(
    model_prob_yes: float,
    yes_ask: float,
    yes_bid: float | None = None,
    fee: float = 0.01,
    model_error: float = 0.03,
    days_to_resolution: float | None = None,
    kelly_multiplier: float = 0.25,
) -> dict[str, Any]:
    """Calcule l'edge nette, l'EV, le filtre de bruit et la taille Kelly fractionnaire (pdf/1 §03, §11-13)."""
    analysis = evaluate_trade(
        model_prob=model_prob_yes,
        yes_ask=yes_ask,
        yes_bid=yes_bid,
        fee=fee,
        model_error=model_error,
        days_to_resolution=days_to_resolution,
    )
    stake = 0.0
    if analysis.passes_gate and analysis.side in ("YES", "NO"):
        yes_exec_price = yes_ask if analysis.side == "YES" else (yes_bid if yes_bid is not None else yes_ask)
        if yes_exec_price > 0.0:
            stake = position_size(
                model_prob=model_prob_yes,
                yes_price=yes_exec_price,
                side=analysis.side,
                kelly_multiplier=kelly_multiplier,
                fee=fee,
            )
    res = asdict(analysis)
    res["recommended_bankroll_share"] = stake
    return res


@mcp.tool()
def remove_market_overround(ask_prices: list[float]) -> dict[str, Any]:
    """Supprime l'overround d'un marché multi-issues et détecte un arbitrage (pdf/1 §02)."""
    return asdict(remove_overround(ask_prices))


@mcp.tool()
def update_bayesian_probability(
    base_rate: float,
    evidences: list[dict[str, Any]],
) -> dict[str, float]:
    """Met à jour un base rate en log-odds avec des preuves (name, p_if_true, p_if_false)."""
    ev_objs = [
        BayesianEvidence(
            name=str(e.get("name", "evidence")),
            p_evidence_if_true=float(e["p_if_true"]),
            p_evidence_if_false=float(e["p_if_false"]),
        )
        for e in evidences
    ]
    posterior = bayesian_update(base_rate, ev_objs)
    return {"base_rate": base_rate, "posterior_prob": posterior}


@mcp.tool()
def compute_beta_shrinkage(
    wins: int,
    losses: int,
    prior_alpha: float = 2.0,
    prior_beta: float = 2.0,
) -> dict[str, float]:
    """Estime un taux de réussite fiable sur petit échantillon via Beta shrinkage (pdf/1 §04)."""
    raw = wins / (wins + losses) if (wins + losses) > 0 else 0.5
    shrunk = beta_shrinkage(wins, losses, prior_alpha, prior_beta)
    return {"raw_win_rate": raw, "shrunk_win_rate": shrunk}


@mcp.tool()
def price_crypto_digital_option(
    spot: float,
    strike: float,
    annual_volatility: float,
    minutes_remaining: float,
) -> dict[str, float]:
    """Calcule P(up) = N(d2) pour un marché binaire court terme type BTC 15 min (pdf/1 §15)."""
    return asdict(digital_option_prob(spot, strike, annual_volatility, minutes_remaining))


@mcp.tool()
def run_sports_game_simulation(
    home_team: str,
    away_team: str,
    home_mean_score: float,
    away_mean_score: float,
    home_std: float = 10.5,
    away_std: float = 10.5,
    spread_line_home: float | None = None,
    total_line: float | None = None,
    n_simulations: int = 10_000,
) -> dict[str, Any]:
    """Simule un match par Monte Carlo (pdf/2 §03) pour obtenir P(win), P(cover) et P(over)."""
    return asdict(
        simulate_game(
            home_team=home_team,
            away_team=away_team,
            home_mean_score=home_mean_score,
            away_mean_score=away_mean_score,
            home_std=home_std,
            away_std=away_std,
            spread_line_home=spread_line_home,
            total_line=total_line,
            n_simulations=n_simulations,
        )
    )


@mcp.tool()
def run_player_prop_simulation(
    player: str,
    stat: str,
    line: float,
    projected_mean: float,
    projected_std: float,
    n_simulations: int = 10_000,
) -> dict[str, Any]:
    """Simule un player prop par Monte Carlo (pdf/2 §03)."""
    return asdict(
        simulate_player_prop(
            player=player,
            stat=stat,
            line=line,
            projected_mean=projected_mean,
            projected_std=projected_std,
            n_simulations=n_simulations,
        )
    )


@mcp.tool()
def simulate_bankroll_drawdown(
    trade_returns: list[float],
    stake_fraction: float = 0.02,
    n_paths: int = 10_000,
) -> dict[str, Any]:
    """Simule 10 000 trajectoires Monte Carlo pour estimer le drawdown 1-sur-20 (pdf/1 §10)."""
    return asdict(monte_carlo_drawdown(trade_returns, stake_fraction=stake_fraction, n_paths=n_paths))


@mcp.tool()
def predict_soccer_match(
    home_team: str,
    away_team: str,
    lambda_home: float,
    lambda_away: float,
    rho: float = -0.05,
) -> dict[str, Any]:
    """Prédit un match de football via Poisson / Dixon-Coles (1X2, O/U 2.5, BTTS, DNB, cotes justes)."""
    return asdict(predict_football_poisson(home_team, away_team, lambda_home, lambda_away, rho=rho))


@mcp.tool()
def analyze_sports_value_bet(
    model_prob: float,
    decimal_odds: float,
    kelly_multiplier: float = 0.25,
    max_stake: float = 0.05,
) -> dict[str, Any]:
    """Évalue un pari sportif en cote décimale (EV%, cote juste, edge, Kelly fractionnaire)."""
    return asdict(evaluate_decimal_bet(model_prob, decimal_odds, kelly_multiplier, max_stake))


@mcp.tool()
def analyze_sports_parlay(
    legs_decimal_odds: list[float],
    legs_model_probs: list[float],
) -> dict[str, Any]:
    """Calcule l'EV et la cote juste d'un pari combiné (hypothèse d'indépendance)."""
    return asdict(evaluate_parlay(legs_decimal_odds, legs_model_probs))


@mcp.tool()
def remove_sports_vig_power(decimal_odds_list: list[float]) -> dict[str, Any]:
    """Supprime la marge bookmaker par la méthode Power (corrige le Favorite-Longshot Bias)."""
    probs = remove_vig_power(decimal_odds_list)
    return {
        "fair_probs": probs,
        "fair_decimal_odds": [1.0 / p for p in probs],
        "vig_pct": (sum(1.0 / o for o in decimal_odds_list) - 1.0) * 100.0,
    }


def main() -> None:
    """Point d'entrée CLI pour lancer le serveur MCP en stdio."""
    mcp.run()


if __name__ == "__main__":
    main()
