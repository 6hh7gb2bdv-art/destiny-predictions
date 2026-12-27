"""Modules 10, 11, 12 (pdf/1) : Critère de Kelly, Kelly fractionnaire, plafonds et Monte Carlo."""

from dataclasses import dataclass
from typing import Sequence

import numpy as np


def kelly_fraction_yes(model_prob: float, yes_price: float, fee: float = 0.0) -> float:
    """Kelly complet après frais pour un achat YES: f* = (p - c_eff) / (1 - c_eff)."""
    if not (0.0 <= model_prob <= 1.0):
        raise ValueError("model_prob doit être dans [0, 1].")
    if not (0.0 < yes_price < 1.0):
        raise ValueError("yes_price doit être dans (0, 1).")
    if fee < 0.0:
        raise ValueError("fee doit être >= 0.")
    eff_cost = yes_price + fee
    if eff_cost >= 1.0 or model_prob <= eff_cost:
        return 0.0
    return (model_prob - eff_cost) / (1.0 - eff_cost)


def kelly_fraction_no(model_prob_yes: float, yes_price: float, fee: float = 0.0) -> float:
    """Kelly complet après frais pour un achat NO (no_ask = 1 - yes_bid)."""
    if not (0.0 <= model_prob_yes <= 1.0):
        raise ValueError("model_prob_yes doit être dans [0, 1].")
    if not (0.0 < yes_price < 1.0):
        raise ValueError("yes_price doit être dans (0, 1).")
    if fee < 0.0:
        raise ValueError("fee doit être >= 0.")
    no_price = 1.0 - yes_price
    eff_cost = no_price + fee
    p_no = 1.0 - model_prob_yes
    if eff_cost >= 1.0 or p_no <= eff_cost:
        return 0.0
    return (p_no - eff_cost) / (1.0 - eff_cost)


def position_size(
    model_prob: float,
    yes_price: float,
    side: str = "YES",
    kelly_multiplier: float = 0.25,
    max_single_bet: float = 0.10,
    theme_current_exposure: float = 0.0,
    max_theme_exposure: float = 0.15,
    fee: float = 0.0,
) -> float:
    """Calcule la part de bankroll à engager avec Kelly fractionnaire après frais + plafond thématique (§12)."""
    s = side.upper()
    if s == "YES":
        full_k = kelly_fraction_yes(model_prob, yes_price, fee=fee)
    elif s == "NO":
        full_k = kelly_fraction_no(model_prob, yes_price, fee=fee)
    else:
        return 0.0

    frac_k = full_k * kelly_multiplier
    remaining_theme_budget = max(0.0, max_theme_exposure - theme_current_exposure)
    return max(0.0, min(frac_k, max_single_bet, remaining_theme_budget))


@dataclass(frozen=True)
class MonteCarloSummary:
    """Résumé d'une simulation Monte Carlo sur l'historique des trades (§10)."""

    n_paths: int
    n_trades_per_path: int
    percentile_5_multiple: float
    median_multiple: float
    percentile_95_multiple: float
    median_max_drawdown: float
    drawdown_1in20: float  # 95e percentile du pire drawdown
    prob_ending_below_start: float


def monte_carlo_drawdown(
    trade_returns: Sequence[float],
    stake_fraction: float = 0.02,
    n_paths: int = 10_000,
    n_trades: int | None = None,
    seed: int = 42,
) -> MonteCarloSummary:
    """Rééchantillonne avec remise les rendements par trade (ex: +1.5 ou -1.0 par unité risquée)
    pour mesurer la distribution du capital final et le drawdown 1-sur-20 (§10).
    """
    if not trade_returns:
        raise ValueError("trade_returns ne peut pas être vide.")
    if not (0.0 < stake_fraction <= 1.0):
        raise ValueError("stake_fraction doit être dans (0, 1].")

    rng = np.random.default_rng(seed)
    returns_arr = np.array(trade_returns, dtype=float)
    horizon = n_trades if n_trades is not None else len(returns_arr)

    # Tirage vectorisé (n_paths, horizon)
    sampled = rng.choice(returns_arr, size=(n_paths, horizon), replace=True)
    # Multiplicateur par étape: 1 + stake_fraction * r_i (borné à > 0)
    step_mult = np.maximum(1e-6, 1.0 + stake_fraction * sampled)
    equity_paths = np.cumprod(step_mult, axis=1)

    # Ajout du point de départ 1.0 pour calculer le drawdown exact
    with_start = np.concatenate([np.ones((n_paths, 1)), equity_paths], axis=1)
    running_peaks = np.maximum.accumulate(with_start, axis=1)
    drawdowns = (running_peaks - with_start) / running_peaks
    max_drawdowns = np.max(drawdowns, axis=1)

    final_multiples = equity_paths[:, -1]

    return MonteCarloSummary(
        n_paths=n_paths,
        n_trades_per_path=horizon,
        percentile_5_multiple=float(np.percentile(final_multiples, 5)),
        median_multiple=float(np.percentile(final_multiples, 50)),
        percentile_95_multiple=float(np.percentile(final_multiples, 95)),
        median_max_drawdown=float(np.percentile(max_drawdowns, 50)),
        drawdown_1in20=float(np.percentile(max_drawdowns, 95)),
        prob_ending_below_start=float(np.mean(final_multiples < 1.0)),
    )
