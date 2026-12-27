"""Simulateur Monte Carlo de matchs et player props (pdf/2 §03)."""

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class GameSimulationResult:
    """Résultat de N simulations d'un match (scores, spread, total, probabilités)."""

    home_team: str
    away_team: str
    n_simulations: int
    home_win_prob: float
    away_win_prob: float
    mean_home_score: float
    mean_away_score: float
    mean_total: float
    mean_spread_home: float  # home - away
    cover_prob_home: float | None = None
    over_prob: float | None = None


def simulate_game(
    home_team: str,
    away_team: str,
    home_mean_score: float,
    away_mean_score: float,
    home_std: float = 10.5,
    away_std: float = 10.5,
    correlation: float = 0.15,
    spread_line_home: float | None = None,
    total_line: float | None = None,
    n_simulations: int = 10_000,
    seed: int = 42,
) -> GameSimulationResult:
    """Simule un match via une loi normale bivariée corrélée (ex: NFL/NBA)."""
    if n_simulations < 100:
        raise ValueError("n_simulations doit être >= 100.")
    if home_std <= 0 or away_std <= 0:
        raise ValueError("home_std et away_std doivent être > 0.")
    if not (-1.0 <= correlation <= 1.0):
        raise ValueError("correlation doit être dans [-1, 1].")

    rng = np.random.default_rng(seed)
    cov = np.array(
        [
            [home_std**2, correlation * home_std * away_std],
            [correlation * home_std * away_std, away_std**2],
        ]
    )
    scores = rng.multivariate_normal(
        mean=[home_mean_score, away_mean_score],
        cov=cov,
        size=n_simulations,
    )
    scores = np.maximum(0.0, scores)
    home_s = scores[:, 0]
    away_s = scores[:, 1]
    totals = home_s + away_s
    margins = home_s - away_s

    cover_prob = (
        float(np.mean((margins + spread_line_home) > 0.0))
        if spread_line_home is not None
        else None
    )
    over_prob = float(np.mean(totals > total_line)) if total_line is not None else None

    return GameSimulationResult(
        home_team=home_team,
        away_team=away_team,
        n_simulations=n_simulations,
        home_win_prob=float(np.mean(home_s > away_s)),
        away_win_prob=float(np.mean(away_s > home_s)),
        mean_home_score=float(np.mean(home_s)),
        mean_away_score=float(np.mean(away_s)),
        mean_total=float(np.mean(totals)),
        mean_spread_home=float(np.mean(margins)),
        cover_prob_home=cover_prob,
        over_prob=over_prob,
    )


@dataclass(frozen=True)
class PlayerPropSimResult:
    """Résultat de simulation Monte Carlo pour un player prop (yards, points, etc.)."""

    player: str
    stat: str
    line: float
    projected_mean: float
    projected_std: float
    prob_over: float
    prob_under: float


def simulate_player_prop(
    player: str,
    stat: str,
    line: float,
    projected_mean: float,
    projected_std: float,
    n_simulations: int = 10_000,
    seed: int = 42,
) -> PlayerPropSimResult:
    """Simule une statistique joueur (tronquée à >= 0) par rapport à une ligne bookmaker."""
    if projected_std <= 0:
        raise ValueError("projected_std doit être > 0.")
    rng = np.random.default_rng(seed)
    draws = np.maximum(0.0, rng.normal(loc=projected_mean, scale=projected_std, size=n_simulations))
    p_over = float(np.mean(draws > line))
    return PlayerPropSimResult(
        player=player,
        stat=stat,
        line=line,
        projected_mean=projected_mean,
        projected_std=projected_std,
        prob_over=p_over,
        prob_under=1.0 - p_over,
    )
