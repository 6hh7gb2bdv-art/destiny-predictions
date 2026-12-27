"""Utilitaires dédiés aux paris sportifs : Value Bet en cotes décimales, Power no-vig, CLV & Combiné."""

import math
from dataclasses import dataclass
from typing import Sequence

from scipy.optimize import brentq


@dataclass(frozen=True)
class DecimalValueBet:
    """Analyse d'un pari sportif en cote décimale."""

    decimal_odds: float
    implied_prob: float
    model_prob: float
    fair_odds: float
    edge_prob: float
    ev_pct: float  # EV = p * odds - 1
    full_kelly: float
    recommended_stake: float
    is_value: bool


def evaluate_decimal_bet(
    model_prob: float,
    decimal_odds: float,
    kelly_multiplier: float = 0.25,
    max_stake: float = 0.05,
    min_edge_prob: float = 0.02,
) -> DecimalValueBet:
    """Calcule la value, l'EV%, la cote juste et le Kelly fractionnaire pour une cote décimale."""
    if not (0.0 < model_prob < 1.0):
        raise ValueError("model_prob doit être dans (0, 1).")
    if decimal_odds <= 1.0:
        raise ValueError("decimal_odds doit être > 1.0.")

    implied = 1.0 / decimal_odds
    fair_odds = 1.0 / model_prob
    edge = model_prob - implied
    ev = model_prob * decimal_odds - 1.0
    b = decimal_odds - 1.0
    full_k = max(0.0, (b * model_prob - (1.0 - model_prob)) / b)
    rec = min(max_stake, full_k * kelly_multiplier) if (ev > 0.0 and edge >= min_edge_prob) else 0.0

    return DecimalValueBet(
        decimal_odds=decimal_odds,
        implied_prob=implied,
        model_prob=model_prob,
        fair_odds=fair_odds,
        edge_prob=edge,
        ev_pct=ev,
        full_kelly=full_k,
        recommended_stake=rec,
        is_value=(ev > 0.0 and edge >= min_edge_prob),
    )


def remove_vig_power(decimal_odds_list: Sequence[float]) -> list[float]:
    """Méthode Power (tient compte du Favorite-Longshot Bias en réduisant plus les outsiders).

    Trouve k > 0 tel que sum((1 / odd_i) ** k) == 1.
    """
    if len(decimal_odds_list) < 2:
        raise ValueError("Il faut au moins 2 cotes.")
    raw = []
    for o in decimal_odds_list:
        if o <= 1.0:
            raise ValueError(f"Cote invalide {o}: doit être > 1.0.")
        raw.append(1.0 / o)
    s = sum(raw)
    if abs(s - 1.0) < 1e-6:
        return raw

    def _f(k: float) -> float:
        return sum(p**k for p in raw) - 1.0

    # Si s > 1 (vig positive), k > 1 ; si s < 1 (arbitrage), 0 < k < 1
    low, high = (1.0, 10.0) if s > 1.0 else (0.05, 1.0)
    k_opt = brentq(_f, low, high)
    return [p**k_opt for p in raw]


def decimal_clv(entry_odds: float, closing_fair_odds: float) -> float:
    """CLV en % pour paris sportifs: (entry_odds / closing_fair_odds) - 1."""
    if entry_odds <= 1.0 or closing_fair_odds <= 1.0:
        raise ValueError("Les cotes doivent être > 1.0.")
    return (entry_odds / closing_fair_odds) - 1.0


@dataclass(frozen=True)
class ParlayAnalysis:
    """Analyse EV d'un pari combiné (en supposant l'indépendance des sélections)."""

    n_legs: int
    combined_decimal_odds: float
    combined_fair_prob: float
    combined_fair_odds: float
    combined_ev_pct: float
    is_value: bool


def evaluate_parlay(legs_decimal_odds: Sequence[float], legs_model_probs: Sequence[float]) -> ParlayAnalysis:
    """Évalue un combiné indépendant: odds = prod(o_i), prob = prod(p_i), EV = prob * odds - 1."""
    if not legs_decimal_odds or len(legs_decimal_odds) != len(legs_model_probs):
        raise ValueError("legs_decimal_odds et legs_model_probs doivent avoir la même taille non nulle.")
    comb_odds = 1.0
    comb_prob = 1.0
    for o, p in zip(legs_decimal_odds, legs_model_probs):
        if o <= 1.0 or not (0.0 < p < 1.0):
            raise ValueError("Chaque cote doit être > 1.0 et chaque proba dans (0, 1).")
        comb_odds *= o
        comb_prob *= p
    ev = comb_prob * comb_odds - 1.0
    fair_odd = (1.0 / comb_prob) if comb_prob > 0 else math.inf
    return ParlayAnalysis(
        n_legs=len(legs_decimal_odds),
        combined_decimal_odds=comb_odds,
        combined_fair_prob=comb_prob,
        combined_fair_odds=fair_odd,
        combined_ev_pct=ev,
        is_value=ev > 0.0,
    )
