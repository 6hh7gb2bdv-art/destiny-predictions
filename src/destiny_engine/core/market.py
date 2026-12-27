"""Module 01 & 02 (pdf/1) : Prix, probabilités, cotes, suppression d'overround et arbitrage."""

from dataclasses import dataclass
from typing import Sequence


def american_to_prob(odds: float) -> float:
    """Convertit une cote américaine (-110, +150) en probabilité implicite brute."""
    if odds == 0:
        raise ValueError("Les cotes américaines ne peuvent pas être 0.")
    if odds < 0:
        return abs(odds) / (abs(odds) + 100.0)
    return 100.0 / (odds + 100.0)


def decimal_to_prob(odds: float) -> float:
    """Convertit une cote décimale (ex: 1.91, 2.50) en probabilité implicite brute."""
    if odds <= 1.0:
        raise ValueError("Une cote décimale doit être strictement supérieure à 1.0.")
    return 1.0 / odds


def prob_to_american(prob: float) -> float:
    """Convertit une probabilité (0 < p < 1) en cote américaine."""
    if not (0.0 < prob < 1.0):
        raise ValueError("La probabilité doit être dans (0, 1).")
    if prob >= 0.5:
        return -100.0 * prob / (1.0 - prob)
    return 100.0 * (1.0 - prob) / prob


def prob_to_decimal(prob: float) -> float:
    """Convertit une probabilité (0 < p < 1) en cote décimale."""
    if not (0.0 < prob < 1.0):
        raise ValueError("La probabilité doit être dans (0, 1).")
    return 1.0 / prob


@dataclass(frozen=True)
class OverroundResult:
    """Résultat de normalisation d'un marché multi-issues."""

    raw_sum: float
    overround: float
    fair_probabilities: list[float]
    is_arbitrage: bool
    arbitrage_gross_profit: float


def remove_overround(ask_prices: Sequence[float]) -> OverroundResult:
    """Supprime l'overround d'un marché à n issues: p_fair = c_i / sum(c_j).

    Détecte également un arbitrage pur si la somme des asks est < 1.0.
    """
    if not ask_prices:
        raise ValueError("ask_prices ne peut pas être vide.")
    for p in ask_prices:
        if p <= 0.0 or p >= 1.0:
            raise ValueError(f"Prix invalide {p}: doit être dans (0, 1).")

    raw_sum = float(sum(ask_prices))
    overround = raw_sum - 1.0
    fair_probs = [float(p / raw_sum) for p in ask_prices]
    is_arb = raw_sum < 1.0
    arb_profit = (1.0 - raw_sum) if is_arb else 0.0
    return OverroundResult(
        raw_sum=raw_sum,
        overround=overround,
        fair_probabilities=fair_probs,
        is_arbitrage=is_arb,
        arbitrage_gross_profit=arb_profit,
    )


def effective_price(side: str, bid: float, ask: float) -> float:
    """Retourne le prix réellement exécutable selon le sens ('BUY' -> ask, 'SELL' -> bid)."""
    s = side.upper()
    if s == "BUY":
        return ask
    if s == "SELL":
        return bid
    raise ValueError(f"Sens inconnu '{side}': utiliser 'BUY' ou 'SELL'.")
