"""Modules 06, 07, 08, 09 (pdf/1) : Significativité, Bonferroni, Deflated Sharpe, CLV & Longshot Bias."""

import math
from collections import defaultdict
from dataclasses import dataclass
from typing import Sequence

import numpy as np
from scipy.stats import norm
from scipy.stats import t as student_t


@dataclass(frozen=True)
class EdgeSignificance:
    """Résultat du test statistique sur (outcome - entry_price)."""

    n_trades: int
    n_independent_events: int
    mean_edge: float
    std_edge: float
    t_statistic: float
    p_value_one_sided: float
    bonferroni_alpha: float
    passes_bonferroni: bool
    required_trades_for_edge: int


def required_trades(expected_edge: float, std_per_trade: float = 0.45, z: float = 2.33) -> int:
    """Formule §07: n = (z * std / edge)^2 (défaut: z=2.33 pour p < 0.01 unilatéral)."""
    if expected_edge <= 0:
        raise ValueError("expected_edge doit être > 0.")
    return math.ceil((z * std_per_trade / expected_edge) ** 2)


def edge_t_test(
    outcomes: Sequence[int],
    entry_prices: Sequence[float],
    event_ids: Sequence[str] | None = None,
    num_strategies_tested: int = 1,
    alpha: float = 0.05,
) -> EdgeSignificance:
    """Teste si la moyenne de (outcome - entry_price) est > 0.

    Regroupe par event_id (§07: 10 paris sur une même élection ≈ 1 événement indépendant).
    Applique la correction de Bonferroni (§08: p < alpha / M).
    """
    if len(outcomes) != len(entry_prices) or not outcomes:
        raise ValueError("outcomes et entry_prices doivent avoir la même taille non nulle.")
    if event_ids is not None and len(event_ids) != len(outcomes):
        raise ValueError("event_ids doit avoir la même taille que outcomes.")

    raw_edges = [o - p for o, p in zip(outcomes, entry_prices)]
    if event_ids is not None:
        grouped: dict[str, list[float]] = defaultdict(list)
        for eid, e in zip(event_ids, raw_edges):
            grouped[eid].append(e)
        sample = np.array([sum(vals) / len(vals) for vals in grouped.values()], dtype=float)
    else:
        sample = np.array(raw_edges, dtype=float)

    n_indep = len(sample)
    mean_e = float(np.mean(sample))
    std_e = float(np.std(sample, ddof=1)) if n_indep > 1 else 0.0
    t_stat = (mean_e / (std_e / math.sqrt(n_indep))) if (n_indep > 1 and std_e > 0) else 0.0
    p_val = (
        float(1.0 - student_t.cdf(t_stat, df=n_indep - 1))
        if (n_indep > 1 and std_e > 0)
        else 0.5
    )
    bonf_alpha = alpha / max(1, num_strategies_tested)

    req_n = required_trades(mean_e) if mean_e > 0 else 10**9

    return EdgeSignificance(
        n_trades=len(outcomes),
        n_independent_events=n_indep,
        mean_edge=mean_e,
        std_edge=std_e,
        t_statistic=t_stat,
        p_value_one_sided=p_val,
        bonferroni_alpha=bonf_alpha,
        passes_bonferroni=p_val < bonf_alpha,
        required_trades_for_edge=req_n,
    )


def deflated_sharpe_ratio(
    observed_sharpe: float,
    n_observations: int,
    num_trials: int,
    skew: float = 0.0,
    kurtosis: float = 3.0,
) -> float:
    """Deflated Sharpe Ratio (Bailey & López de Prado, cité en §08).

    `observed_sharpe` doit être un Sharpe **par observation** (non annualisé), cohérent
    avec `n_observations`. `kurtosis` est la kurtosis brute (3.0 pour une loi normale).
    Retourne la probabilité que le Sharpe observé dépasse le maximum attendu sous H0
    après `num_trials` essais indépendants.
    """
    if n_observations < 2 or num_trials < 1:
        raise ValueError("n_observations >= 2 et num_trials >= 1 requis.")

    if num_trials == 1:
        sr_benchmark = 0.0
    else:
        euler_gamma = 0.5772156649
        z1 = norm.ppf(1.0 - 1.0 / num_trials)
        z2 = norm.ppf(1.0 - 1.0 / (num_trials * math.e))
        # Approximation standard du max de M gaussiennes * écart-type des Sharpes sous H0
        sr_std = math.sqrt(1.0 / max(1, n_observations - 1))
        sr_benchmark = sr_std * ((1.0 - euler_gamma) * z1 + euler_gamma * z2)

    denom_inner = 1.0 - skew * observed_sharpe + ((kurtosis - 1.0) / 4.0) * (observed_sharpe**2)
    denom = math.sqrt(max(1e-9, denom_inner))
    z_stat = (observed_sharpe - sr_benchmark) * math.sqrt(n_observations - 1) / denom
    return float(norm.cdf(z_stat))


@dataclass(frozen=True)
class CLVReport:
    """Rapport de Closing Line Value (§09)."""

    n_trades: int
    mean_clv: float
    std_clv: float
    t_statistic: float
    positive_clv_rate: float


def compute_clv(
    entry_prices: Sequence[float],
    closing_prices: Sequence[float],
    sides: Sequence[str] | None = None,
) -> CLVReport:
    """Calcule la Closing Line Value: closing - entry (YES) ou entry - closing (NO)."""
    if len(entry_prices) != len(closing_prices) or not entry_prices:
        raise ValueError("entry_prices et closing_prices doivent avoir la même taille non nulle.")
    if sides is not None and len(sides) != len(entry_prices):
        raise ValueError("sides doit avoir la même taille que entry_prices.")

    clvs: list[float] = []
    for i, (ent, clo) in enumerate(zip(entry_prices, closing_prices)):
        side = sides[i].upper() if sides else "YES"
        clvs.append((clo - ent) if side == "YES" else (ent - clo))

    arr = np.array(clvs, dtype=float)
    mean_c = float(np.mean(arr))
    std_c = float(np.std(arr, ddof=1)) if len(arr) > 1 else 0.0
    t_stat = (mean_c / (std_c / math.sqrt(len(arr)))) if (len(arr) > 1 and std_c > 0) else 0.0
    pos_rate = float(np.mean(arr > 0))
    return CLVReport(
        n_trades=len(arr),
        mean_clv=mean_c,
        std_clv=std_c,
        t_statistic=t_stat,
        positive_clv_rate=pos_rate,
    )


@dataclass(frozen=True)
class BiasBucket:
    """Un bucket de prix pour analyser le Favorite-Longshot Bias (§06)."""

    price_low: float
    price_high: float
    count: int
    mean_price: float
    observed_win_rate: float
    mean_excess_return: float  # average(outcome - price)


def favorite_longshot_bias(
    prices: Sequence[float],
    outcomes: Sequence[int],
    buckets: Sequence[tuple[float, float]] = (
        (0.0, 0.15),
        (0.15, 0.35),
        (0.35, 0.65),
        (0.65, 0.85),
        (0.85, 1.0),
    ),
) -> list[BiasBucket]:
    """Diagnostique le Favorite-Longshot Bias sur des marchés résolus."""
    if len(prices) != len(outcomes) or not prices:
        raise ValueError("prices et outcomes doivent avoir la même taille non nulle.")
    for p, o in zip(prices, outcomes):
        if not (0.0 <= p <= 1.0):
            raise ValueError(f"Prix invalide {p}: doit être dans [0, 1].")
        if o not in (0, 1):
            raise ValueError("Les outcomes doivent être 0 ou 1.")
    results: list[BiasBucket] = []
    for low, high in buckets:
        items = [
            (p, o)
            for p, o in zip(prices, outcomes)
            if (low <= p < high) or (high == 1.0 and p == 1.0)
        ]
        if not items:
            continue
        mp = sum(p for p, _ in items) / len(items)
        wr = sum(o for _, o in items) / len(items)
        results.append(
            BiasBucket(
                price_low=low,
                price_high=high,
                count=len(items),
                mean_price=mp,
                observed_win_rate=wr,
                mean_excess_return=wr - mp,
            )
        )
    return results
