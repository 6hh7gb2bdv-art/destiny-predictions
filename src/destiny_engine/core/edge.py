"""Module 03 & 13 (pdf/1) : Edge, EV nette, filtre de bruit et rendement annualisé."""

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class EdgeAnalysis:
    """Analyse complète d'un trade potentiel YES ou NO."""

    side: str  # "YES" | "NO" | "NONE"
    model_prob: float
    market_price: float
    gross_edge: float
    fee: float
    half_spread: float
    model_error: float
    net_ev: float
    expected_return: float
    annualized_return: float | None
    passes_gate: bool
    reason: str


def compute_ev(model_prob: float, yes_price: float, side: str = "YES", fee: float = 0.0) -> float:
    """Calcule l'EV par contrat: EV(YES) = p - c - fee, EV(NO) = c - p - fee."""
    s = side.upper()
    if s == "YES":
        return model_prob - yes_price - fee
    if s == "NO":
        return yes_price - model_prob - fee
    raise ValueError(f"Sens inconnu '{side}': utiliser 'YES' ou 'NO'.")


def annualized_return(period_return: float, days_to_resolution: float) -> float:
    """Rendement annualisé: R_annual = (1 + R)^(365/d) - 1.

    Utilise exp/log1p avec protection contre l'OverflowError sur les marchés très court terme.
    """
    if days_to_resolution <= 0:
        raise ValueError("days_to_resolution doit être > 0.")
    if period_return <= -1.0:
        return -1.0
    log_growth = (365.0 / days_to_resolution) * math.log1p(period_return)
    if log_growth > 709.0:  # ~ log(sys.float_info.max)
        return float("inf")
    return math.expm1(log_growth)


def evaluate_trade(
    model_prob: float,
    yes_ask: float,
    yes_bid: float | None = None,
    fee: float = 0.01,
    model_error: float = 0.03,
    days_to_resolution: float | None = None,
) -> EdgeAnalysis:
    """Évalue YES et NO, puis applique la règle:
    Trade uniquement si edge > fee + half_spread + model_error.
    """
    if not (0.0 < model_prob < 1.0):
        raise ValueError("model_prob doit être dans (0, 1).")
    if not (0.0 < yes_ask < 1.0):
        raise ValueError("yes_ask doit être dans (0, 1).")
    if fee < 0.0:
        raise ValueError("fee doit être >= 0.")
    if model_error < 0.0:
        raise ValueError("model_error doit être >= 0.")

    bid = yes_bid if yes_bid is not None else yes_ask
    if not (0.0 <= bid <= 1.0):
        raise ValueError("yes_bid doit être dans [0, 1].")
    if bid > yes_ask:
        raise ValueError("yes_bid ne peut pas dépasser yes_ask.")

    spread = yes_ask - bid
    half_spread = spread / 2.0

    # Prix d'achat NO implicite = 1 - yes_bid (ou 1 - yes_ask si carnet symétrique)
    no_ask = 1.0 - bid
    yes_edge = model_prob - yes_ask
    no_edge = (1.0 - model_prob) - no_ask  # = bid - model_prob

    if yes_edge >= no_edge:
        side = "YES"
        entry_price = yes_ask
        gross_edge = yes_edge
    else:
        side = "NO"
        entry_price = no_ask
        gross_edge = no_edge

    net_ev = gross_edge - fee
    friction_threshold = fee + half_spread + model_error
    passes = gross_edge > friction_threshold and net_ev > 0.0

    if gross_edge <= 0.0:
        side_out = "NONE"
        reason = "Aucun edge positif (YES ni NO)."
    elif not passes:
        side_out = side
        reason = (
            f"Edge ({gross_edge:.3f}) <= seuil friction+erreur "
            f"({friction_threshold:.3f} = frais {fee:.3f} + demi-spread {half_spread:.3f} + erreur {model_error:.3f})."
        )
    else:
        side_out = side
        reason = f"Edge valide ({gross_edge:.3f} > {friction_threshold:.3f}), EV nette = {net_ev:.3f}."

    total_cost = entry_price + fee
    exp_ret = net_ev / total_cost if total_cost > 0 else 0.0
    ann_ret = (
        annualized_return(exp_ret, days_to_resolution)
        if days_to_resolution is not None and days_to_resolution > 0
        else None
    )

    return EdgeAnalysis(
        side=side_out,
        model_prob=model_prob,
        market_price=entry_price,
        gross_edge=gross_edge,
        fee=fee,
        half_spread=half_spread,
        model_error=model_error,
        net_ev=net_ev,
        expected_return=exp_ret,
        annualized_return=ann_ret,
        passes_gate=passes,
        reason=reason,
    )
